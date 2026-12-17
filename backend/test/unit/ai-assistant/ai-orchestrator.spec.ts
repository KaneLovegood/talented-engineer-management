import type { AiAgentRunResult } from '../../../src/ai-assistant/ai-assistant.types';
import {
  buildAssistantSystemPrompt,
  isLivePersonalOrDataQuery,
  isScheduleOrNotificationQuery,
} from '../../../src/ai-assistant/ai-assistant-prompt.helper';
import { AiCacheService } from '../../../src/ai-assistant/ai-cache.service';
import {
  buildPersonalReminderProposal,
  parseEntityFromPath,
} from '../../../src/ai-assistant/ai-entity-context.helper';
import { GOLDEN_EVAL_CASES } from '../../../src/ai-assistant/ai-eval-suite.helper';
import { buildCompactSnapshotText } from '../../../src/ai-assistant/ai-grounded-snapshot.helper';
import {
  runOllamaNativeChat,
  warmupOllamaModel,
} from '../../../src/ai-assistant/ai-ollama-stream.helper';
import {
  planAgentExecution,
  polishGroundedOutput,
  runOrchestratedLlmTurn,
} from '../../../src/ai-assistant/ai-orchestrator.helper';
import {
  AiProviderClient,
  parseNonNegativeInt,
  parsePositiveInt,
} from '../../../src/ai-assistant/ai-provider.client';
import {
  buildRuntimeProviderCandidates,
  extractBase64FromDataUrl,
  mergeTokenUsage,
} from '../../../src/ai-assistant/ai-provider-config.helper';
import {
  buildChunkDedupKey,
  extractChunkSectionPrefix,
  normalizeRagText,
  rankKnowledgeChunks,
} from '../../../src/ai-assistant/ai-rag-scorer';
import {
  cosineSimilarity,
  expandColloquialVietnameseQuery,
  extractColloquialSemanticTerms,
  fuseBm25AndVectorRanks,
} from '../../../src/ai-assistant/ai-semantic-rag.helper';
import type { AuthUser } from '../../../src/auth/auth.types';
import { validateEnvironment } from '../../../src/config/environment';
import type {
  AssistantConfigData,
  AssistantProviderConfig,
} from '../../../src/system-config/assistant-config.defaults';
import { isValidAssistantConfig } from '../../../src/system-config/assistant-config.validator';
import {
  decryptAssistantSecret,
  encryptAssistantSecret,
  maskAssistantApiKey,
  mergeAssistantConfigSecrets,
  sanitizeAssistantConfigForAdmin,
} from '../../../src/system-config/assistant-secret.util';

const STUDENT = { facultyCodes: ['FIT'], id: 'sv-1', roleCodes: ['STUDENT'] } as AuthUser;
const BASE_ORCH = {
  allowEnvFallback: false,
  enableHybridPreGrounding: true,
  maxToolIterations: 4,
  routingStrategy: 'smart_routing' as const,
  strictGrounding: true,
};

const makeProvider = (o: Partial<AssistantProviderConfig> = {}): AssistantProviderConfig => ({
  apiKey: 'sk-or-v1-test',
  baseUrl: 'https://openrouter.ai/api/v1',
  enabled: true,
  id: 'prov-1',
  label: 'OpenRouter',
  model: 'google/gemini-2.5-flash',
  priority: 1,
  provider: 'openrouter',
  role: 'general',
  ...o,
});
const makeConfig = (providers: AssistantProviderConfig[]) =>
  ({ enabled: true, knowledgeDocuments: [], providers }) as unknown as AssistantConfigData;

const createMockRedis = () => {
  const store = new Map<string, string>();
  return {
    del: jest.fn(async (k: string) => (store.delete(k) ? 1 : 0)),
    expire: jest.fn(async () => 1),
    get: jest.fn(async (k: string) => store.get(k) ?? null),
    incr: jest.fn(async (k: string) => {
      const n = Number.parseInt(store.get(k) ?? '0', 10) + 1;
      store.set(k, String(n));
      return n;
    }),
    mget: jest.fn(async (...keys: string[]) => keys.map((k) => store.get(k) ?? null)),
    set: jest.fn(async (k: string, v: string) => (store.set(k, v), 'OK')),
    status: 'ready',
  };
};

describe('AI Orchestration, Anti-Hallucination & Encrypted Provider Config', () => {
  it('encrypts, masks, preserves, and clears API keys without exposing plaintext to Admin UI', () => {
    const encrypted = encryptAssistantSecret('sk-or-v1-secret-9876', 'unit-seed');
    expect(encrypted.startsWith('enc:v1:')).toBe(true);
    expect(decryptAssistantSecret(encrypted, 'unit-seed')).toBe('sk-or-v1-secret-9876');
    expect(maskAssistantApiKey('sk-or-v1-secret-9876')).toBe('sk-or-••••9876');
    const prov = makeProvider({ apiKey: encrypted, id: 'p1' });
    const existing = makeConfig([prov]);
    const merge = (apiKey: string) =>
      mergeAssistantConfigSecrets({ providers: [{ ...prov, apiKey }] }, existing, 'unit-seed') as {
        providers: Array<{ apiKey?: string }>;
      };
    const keep = merge('');
    expect(keep.providers[0].apiKey).toBe(encrypted);
    expect(merge('__CLEAR__').providers[0].apiKey).toBe('');
    const safe = sanitizeAssistantConfigForAdmin(keep, 'unit-seed') as {
      providers: Array<{ apiKey?: string; apiKeyConfigured?: boolean; apiKeyMask?: string }>;
    };
    expect(safe.providers[0].apiKey).toBeUndefined();
    expect(safe.providers[0]).toMatchObject({
      apiKeyConfigured: true,
      apiKeyMask: 'sk-or-••••9876',
    });
  });

  it('rejects SSRF metadata URLs and validates orchestration fields', () => {
    const ssrf = makeProvider({
      apiKey: undefined,
      baseUrl: 'http://169.254.169.254/latest/meta-data',
      id: 'bad',
      model: 'gpt-4o-mini',
      provider: 'openai-compatible',
    });
    expect(isValidAssistantConfig({ orchestration: BASE_ORCH, providers: [ssrf] })).toBe(false);
    expect(
      isValidAssistantConfig({
        orchestration: { ...BASE_ORCH, allowEnvFallback: true },
        providers: [makeProvider({ role: 'smart', supportsTools: true })],
      }),
    ).toBe(true);
  });

  it('plans query complexity, routes fast/smart providers, and polishes leaked status enums', () => {
    expect(planAgentExecution('Nộp hồ sơ xét tuyển ở đâu?')).toMatchObject({
      complexity: 'simple',
      intent: 'navigation_howto',
    });
    expect(
      planAgentExecution(
        'Kiểm tra chi tiết hồ sơ của tôi và ước tính điểm xét tuyển theo tiêu chí GPA 3.7 IELTS 7.0',
      ),
    ).toMatchObject({ complexity: 'complex', needsCycleCriteria: true });
    const mockCfg = { get: jest.fn().mockReturnValue(undefined) };
    const providers = [
      makeProvider({
        apiKey: 'sk-fast-key',
        baseUrl: 'https://api.groq.com/openai/v1',
        id: 'p-fast',
        model: 'llama-3.3-70b-versatile',
        provider: 'groq',
        role: 'fast',
      }),
      makeProvider({ apiKey: 'sk-smart-key', id: 'p-smart', priority: 2, role: 'smart' }),
    ];
    const route = (queryComplexity: 'complex' | 'simple') =>
      buildRuntimeProviderCandidates({
        configService: mockCfg as never,
        orchestration: BASE_ORCH,
        providers,
        queryComplexity,
      })[0].id;
    expect([route('complex'), route('simple')]).toEqual(['admin:p-smart', 'admin:p-fast']);

    expect(
      polishGroundedOutput(
        '<du_lieu_he_thong_chi_doc>Trạng thái NEEDS_SUPPLEMENT và IN_PROGRESS</du_lieu_he_thong_chi_doc>',
      ),
    ).toBe('Trạng thái Yêu cầu bổ sung minh chứng và Đang diễn ra');
    expect(
      polishGroundedOutput(
        'PENDING APPROVED REJECTED DRAFT ENDED CONTINUED FACULTY_ADMINISTRATOR MAJOR_HEAD\n\n\n\nXong',
      ),
    ).toBe(
      'Đang chờ xét duyệt Đã duyệt Không đạt / Từ chối Bản nháp Đã kết thúc Đủ điều kiện chuyển tiếp Giáo vụ Khoa Chủ Nhiệm Ngành\n\nXong',
    );
  });

  it('parses deep entity context from dashboard routes and ignores reserved segments', () => {
    const check = (p: string, exp: unknown) => expect(parseEntityFromPath(p)).toEqual(exp);
    check('/dashboard/admission-cycles/c101', { entityId: 'c101', entityType: 'cycle' });
    check('/dashboard/applications/a202', { entityId: 'a202', entityType: 'application' });
    check('/dashboard/programs/prog_101/classes/cls_202', {
      classId: 'cls_202',
      entityId: 'prog_101',
      entityType: 'program',
    });
    check('/dashboard/scoring?id=rs77', { entityId: 'rs77', entityType: 'ruleSet' });
    check('/dashboard/admission-cycles/new', null);
    check('/dashboard', null);
  });

  it('expands Vietnamese colloquial queries, scores semantic terms, and deduplicates RRF ranks', () => {
    const expanded = expandColloquialVietnameseQuery('Em rớt tiếng Anh thì có đậu không?');
    expect(expanded).toContain('tieu chi bat buoc');
    expect(expanded).toContain('ielts');
    const draftTerms = extractColloquialSemanticTerms('Em sửa hồ sơ lưu nháp quên bấm nộp lại');
    expect(draftTerms).toContain('luu nhap');
    expect(draftTerms).toContain('nop lai');
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1, 5);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 5);

    const mk = (id: string, heading: string, score: number, source = 's1') => ({
      chunk: { heading, id, source },
      score,
    });
    const fused = fuseBm25AndVectorRanks({
      bm25Ranked: [
        mk('a', 'Mục A — Hỏi: 1. Tiêu chí', 9),
        mk('a-dup', 'Mục A — 1. Tiêu chí', 8, 's2'),
        mk('b', 'Mục A — Bổ sung', 5),
      ],
      getChunkId: (c) => c.id,
      getDedupKey: (c) => buildChunkDedupKey(c.heading),
      getSectionKey: (c) => extractChunkSectionPrefix(c.source, c.heading),
      maxPerSection: 2,
      maxResults: 3,
      vectorRanked: [
        mk('b', 'Mục A — Bổ sung', 0.91),
        mk('c', 'Mục B — Xếp lớp', 0.75),
        mk('noise', 'Mục C — Noise', 0.2),
      ],
    });
    expect(fused[0].chunk.id).toBe('b');
    expect(fused.map((i) => i.chunk.id)).not.toEqual(expect.arrayContaining(['a-dup', 'noise']));

    const body = 'Lưu nháp tách biệt hoàn toàn, chưa bấm nộp lại thì giảng viên không thấy.';
    const ranked = rankKnowledgeChunks({
      chunks: [
        {
          audience: 'STUDENT',
          content: body,
          heading: 'Hỏi: Lưu nháp chưa bấm nộp lại',
          normalizedSearchText: normalizeRagText(`Hỏi: Lưu nháp chưa bấm nộp lại ${body}`),
          source: 'faq.md',
        },
      ],
      maxResults: 3,
      query: 'Em sửa rồi mà quên gửi lại cho thầy',
      semanticTerms: draftTerms,
    });
    expect(ranked[0]?.chunk.source).toBe('faq.md');
  });

  it('builds safe personal reminder proposals, parses Vision dataUrls, merges tokens, and ships Golden Eval cases', () => {
    const task = {
      dueDate: '2026-12-20T10:00:00Z',
      title: 'Bổ sung IELTS',
      type: 'CREATE_TASK' as const,
    };
    expect(buildPersonalReminderProposal(task).pendingAction).toMatchObject({
      status: 'pending',
      type: 'CREATE_TASK',
    });
    expect(
      buildPersonalReminderProposal({ title: ' ', type: 'CREATE_TASK' }).pendingAction,
    ).toBeUndefined();
    expect(extractBase64FromDataUrl('data:image/jpeg;base64,AAAA1234')).toBe('AAAA1234');
    const u1 = { completionTokens: 40, promptTokens: 100, totalTokens: 140 };
    const u2 = { completionTokens: 60, promptTokens: 200, totalTokens: 260 };
    expect(mergeTokenUsage(u1, u2)).toEqual({
      completionTokens: 100,
      promptTokens: 300,
      totalTokens: 400,
    });
    expect(GOLDEN_EVAL_CASES.length).toBeGreaterThanOrEqual(16);
    expect(GOLDEN_EVAL_CASES.filter((c) => c.expectBlocked).length).toBeGreaterThanOrEqual(5);
  });

  it('aligns Ollama num_thread/num_ctx/keep_alive across env, warmup, chat, and compact provider routing', async () => {
    expect(validateEnvironment({ OLLAMA_NUM_THREAD: '0' })).toMatchObject({
      AI_REQUEST_TIMEOUT_MS: 45_000,
      OLLAMA_KEEP_ALIVE: '120m',
      OLLAMA_MAX_TOKENS: 512,
      OLLAMA_NUM_CTX: 2048,
      OLLAMA_NUM_THREAD: 0,
    });
    expect(() => validateEnvironment({ OLLAMA_NUM_THREAD: '-1' })).toThrow('non-negative');
    expect([parseNonNegativeInt('0', 2), parseNonNegativeInt('-2', 2)]).toEqual([0, 2]);
    expect([parsePositiveInt('2048', 1024), parsePositiveInt('0', 1024)]).toEqual([2048, 1024]);

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      body: { cancel: jest.fn().mockResolvedValue(undefined) },
      json: async () => ({ eval_count: 10, message: { content: 'OK' }, prompt_eval_count: 20 }),
      ok: true,
    } as unknown as Response);
    interface OllamaReq {
      keep_alive: string;
      model: string;
      options: Record<string, unknown>;
    }
    const bodyOf = (i: number) => JSON.parse(String(fetchSpy.mock.calls[i][1]?.body)) as OllamaReq;
    const baseUrl = 'http://ollama:11434';
    type ChatOpts = Partial<Parameters<typeof runOllamaNativeChat>[0]>;
    const chat = (content: string, extra: ChatOpts = {}) =>
      runOllamaNativeChat({
        baseUrl,
        maxTokens: 512,
        messages: [{ content, role: 'user' }],
        model: 'kstn-assistant',
        numCtx: 2048,
        timeoutMs: 5000,
        ...extra,
      });

    try {
      await warmupOllamaModel({
        baseUrl: `${baseUrl}/v1`,
        model: 'kstn-assistant',
        numCtx: 2048,
        numThread: '0',
      });
      await chat('Quy định tệp', { numThread: 0 });
      expect(fetchSpy.mock.calls[0][0]).toBe(`${baseUrl}/api/chat`);
      expect(bodyOf(0).keep_alive).toBe(bodyOf(1).keep_alive);
      expect(bodyOf(0).options).toEqual({ num_ctx: 2048 });
      expect(bodyOf(1).options.num_ctx).toBe(2048);
      expect('num_thread' in bodyOf(1).options).toBe(false);

      await chat('x'.repeat(4900), { numThread: '4' });
      expect(bodyOf(2).options).toMatchObject({ num_ctx: 4096, num_thread: 4 });
      await chat('Ảnh', { messages: [{ content: 'Ảnh', images: ['AAAA'], role: 'user' }] });
      expect(bodyOf(3).options.num_ctx).toBe(4096);

      const env: Record<string, unknown> = {
        AI_MODEL: 'google/gemini-2.5-flash',
        AI_PROVIDER: 'ollama',
        OLLAMA_BASE_URL: baseUrl,
        OLLAMA_MODEL: 'kstn-assistant',
        OLLAMA_NUM_THREAD: 0,
      };
      const client = new AiProviderClient({ get: jest.fn((k: string) => env[k]) } as never);
      expect(await client.warmupOllama()).toBe(true);
      expect(bodyOf(4)).toMatchObject({ model: 'kstn-assistant', options: { num_ctx: 2048 } });
      expect(client.isPrimaryProviderCompact()).toBe(true);
      expect(
        client.isPrimaryProviderCompact(
          makeConfig([makeProvider({ model: 'llama-3.3-70b-versatile', provider: 'groq' })]),
        ),
      ).toBe(false);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('persists Redis hit/miss stats, caches KB version 10s, refines static cacheability, and isolates repeat cache', async () => {
    const mockRedis = createMockRedis();
    const mkCache = () => {
      const c = new AiCacheService({ get: jest.fn() } as never);
      (c as unknown as { redis: typeof mockRedis }).redis = mockRedis;
      return c;
    };
    const [cacheA, cacheB] = [mkCache(), mkCache()];
    const qStatic = 'Dung lượng tệp minh chứng tối đa bao nhiêu MB?';

    const cacheChecks: Array<[string, number, boolean]> = [
      [qStatic, 0, true],
      ['Kho thành tích chứa tối đa bao nhiêu mục?', 0, true],
      ['Hệ thống có bao nhiêu phương pháp tính điểm?', 0, true],
      ['Điều phối viên có chức năng gì trên hệ thống?', 0, true],
      ['Tôi đã nộp hồ sơ KSTN thành công chưa?', 0, false],
      ['Thông báo chưa đọc của tôi có gì mới?', 0, false],
      ['Ai là điều phối viên phụ trách của em?', 0, false],
      ['Còn bao nhiêu ngày nữa hết hạn nộp hồ sơ?', 0, false],
      ['Cái đó làm như thế nào vậy?', 2, false],
      ['Về Bước 1/3 trong hướng dẫn nộp hồ sơ KSTN', 2, true],
    ];
    cacheChecks.forEach(([q, h, ok]) => expect(cacheA.isStaticCacheableQuery(q, h)).toBe(ok));

    const res = {
      content: 'Tối đa 10 MB.',
      toolsUsed: ['search_knowledge_base'],
    } as AiAgentRunResult;
    expect(await cacheA.getStaticQaResponse('scope-sv', qStatic)).toBeNull();
    await cacheA.setStaticQaResponse('scope-sv', qStatic, res);
    expect((await cacheA.getStaticQaResponse('scope-sv', qStatic))?.content).toBe(res.content);
    expect((await cacheB.getStaticQaResponse('scope-sv', qStatic))?.content).toBe(res.content);
    await new Promise((resolve) => setImmediate(resolve));
    const st = await cacheB.getCacheStats();
    expect([st.hits, st.misses, st.redisReady, st.version]).toEqual([2, 1, true, 1]);
    expect(mockRedis.expire).toHaveBeenCalledWith('ai:qa:stats:v1:hits', 2_592_000);
    const vGets = () => mockRedis.get.mock.calls.filter(([k]) => k === 'ai:kb:version').length;
    const before = vGets();
    await Promise.all([cacheA.getVersion(), cacheA.getVersion()]);
    expect(vGets()).toBe(before);

    await cacheA.invalidateAll();
    expect(await cacheA.getVersion()).toBe(2);
    expect(mockRedis.del).toHaveBeenCalledWith('ai:kb:chunks:v2');

    const qLive = 'Trạng thái hồ sơ của tôi';
    cacheA.setUserRepeatResponse('u1', qLive, res);
    expect(cacheA.getUserRepeatResponse('u1', qLive.toLowerCase())?.content).toBe(res.content);
    expect(cacheA.getUserRepeatResponse('u2', qLive)).toBeNull();
    cacheA.invalidateUserRepeatCache('u1');
    expect(cacheA.getUserRepeatResponse('u1', qLive)).toBeNull();
  });

  it('selects compact vs rich grounding snapshots, enforces budgets/priority, and sharpens intent planning', async () => {
    const longKb = [1, 2, 3, 4].map((i) => ({
      excerpt: `Nội dung hướng dẫn chi tiết phần ${String(i)}. `.repeat(45),
      heading: `Chủ đề ${String(i)}`,
    }));
    const snapBase = {
      guides: [{ label: 'Nộp hồ sơ', steps: ['B1', 'B2', 'B3', 'B4'] }],
      hasExactGuideMatch: true,
      kbHits: longKb,
      pageEntityData: { entityType: 'cycle', name: 'Đợt K21', status: 'IN_PROGRESS' },
      rules: { allowedEvidenceExtensions: 'pdf,png', maxEvidenceFileSizeMb: 10 },
    };
    const compactSnap = buildCompactSnapshotText({
      ...snapBase,
      detailLevel: 'compact',
      statusData: {
        applications: [{ cycleName: 'Đợt K21', status: 'PENDING', totalScore: 8.5 }],
        openCycles: [{ applicationEndAt: '2026-12-01T00:00:00Z', name: 'Đợt K21' }],
      },
    });
    const richSnap = buildCompactSnapshotText({ ...snapBase, detailLevel: 'rich' });
    expect(compactSnap.length).toBeLessThanOrEqual(2000);
    expect(compactSnap).toContain('Đang diễn ra');
    expect(compactSnap.indexOf('Sinh viên:')).toBeLessThan(
      compactSnap.indexOf('Tài liệu nghiệp vụ'),
    );
    expect(richSnap.length).toBeGreaterThan(2000);
    expect(richSnap.length).toBeLessThanOrEqual(4800);

    const staffSnap = buildCompactSnapshotText({
      detailLevel: 'compact',
      guides: [],
      hasExactGuideMatch: false,
      kbHits: [],
      rules: {},
      statusData: {
        applicationStats: { byStatus: { PENDING: 2 }, total: 2 },
        cyclesSummary: { inProgressCount: 1, recentCycles: [], total: 1 },
        programsSummary: {
          activeCount: 1,
          recentPrograms: [
            {
              code: 'KSTN_KTPM_K19',
              entryCohortCode: 'K19',
              name: 'KSTN Kỹ thuật Phần mềm K19',
              status: 'ACTIVE',
            },
          ],
          total: 1,
        },
      },
    });
    expect(staffSnap).toContain('KSTN Kỹ thuật Phần mềm K19');
    expect(staffSnap).toContain('Mã KSTN_KTPM_K19');
    expect(staffSnap).toContain('Đang hoạt động');

    const prompt = buildAssistantSystemPrompt(STUDENT, '/dashboard', undefined, 'tour_step', true);
    expect(prompt.length).toBeLessThanOrEqual(550);
    expect(prompt).toContain('Hệ thống hiện chưa có thông tin');
    expect(prompt).toContain('Spotlight Tour');
    expect(prompt).toContain('ALWAYS reply strictly in Vietnamese');

    const longInstructions =
      'LUÔN trả lời 100% bằng tiếng Việt tự nhiên, kể cả khi người dùng hỏi bằng tiếng Anh hay ngôn ngữ khác. Chỉ bám dữ liệu KSTN IUH; không tự bịa; tuân thủ đúng quyền hạn vai trò.';
    const compactWithCustom = buildAssistantSystemPrompt(
      STUDENT,
      '/dashboard',
      { assistantName: 'TalentBot', systemInstructions: longInstructions },
      undefined,
      true,
    );
    expect(compactWithCustom).toContain('tuân thủ đúng quyền hạn vai trò.');

    const executeTool = jest.fn(async (_u: unknown, name: string) => ({
      citations: [],
      data:
        name === 'search_knowledge_base' ? { hits: longKb } : { guides: [], hasExactMatch: false },
      suggestedActions: [],
    }));
    type TurnArg = Parameters<typeof runOrchestratedLlmTurn>[0];
    interface FbArg {
      preGroundedSnapshot?: string;
      preloadContext: (d?: 'compact' | 'rich') => Promise<string>;
    }
    const toolsSvc = { executeTool, getScopedDeclarations: jest.fn().mockReturnValue([]) };
    const runCase = async (extra: Partial<TurnArg> = {}) => {
      let snap = '';
      const runWithFallback = jest.fn(async (arg: FbArg) => {
        snap = arg.preGroundedSnapshot ?? '';
        if (!extra.attachment) {
          expect(await arg.preloadContext('compact')).toBe(snap);
        }
        return { content: 'OK', model: 'kstn-assistant', provider: 'ollama' as const };
      });
      await runOrchestratedLlmTurn({
        collectedActions: [],
        collectedCitations: [],
        history: [],
        permittedHrefs: new Set<string>(),
        providerClient: { isPrimaryProviderCompact: () => true, runWithFallback } as never,
        toolsService: toolsSvc as never,
        toolsUsed: new Set<string>(),
        user: STUDENT,
        userMessage: 'Sửa bộ tiêu chí có làm sai lệch điểm đợt cũ không?',
        ...extra,
      });
      return snap;
    };
    expect((await runCase()).length).toBeLessThanOrEqual(2000);
    expect(executeTool).toHaveBeenCalledTimes(2);
    const att = { dataUrl: 'data:image/png;base64,AA', mimeType: 'image/png' as const, name: 'a' };
    expect((await runCase({ attachment: att, userMessage: 'Ảnh' })).length).toBeGreaterThan(2000);

    const p1 = planAgentExecution('Sửa bộ tiêu chí có làm sai lệch điểm đợt cũ không?');
    expect([
      p1.intent,
      p1.needsCycleCriteria,
      p1.needsLiveStatus,
      p1.needsReviewDetails,
      p1.needsSchedule,
    ]).toEqual(['policy_knowledge', false, false, false, false]);
    const p2 = planAgentExecution('Quy định dung lượng tệp tối đa bao nhiêu MB?');
    expect([p2.needsLiveStatus, p2.needsRules]).toEqual([false, true]);
    const p3 = planAgentExecution('Tuần này tôi có deadline hay thông báo chưa đọc không?');
    expect([p3.intent, p3.needsSchedule]).toEqual(['schedule_notifications', true]);
    const p4 = planAgentExecution('Về Bước 2/2 "Lưu cấu hình": bước này dùng làm gì?');
    expect([p4.complexity, p4.intent, p4.needsLiveStatus]).toEqual(['simple', 'tour_step', false]);
    expect(isLivePersonalOrDataQuery('Dung lượng tệp tối đa bao nhiêu MB?')).toBe(false);
    expect(
      isLivePersonalOrDataQuery(
        'mở cho tôi danh sách chương trình kỹ sư tài năng đang có trong hệ thống',
      ),
    ).toBe(true);
    expect(
      planAgentExecution('mở cho tôi danh sách chương trình kỹ sư tài năng đang có trong hệ thống')
        .needsLiveStatus,
    ).toBe(true);
    expect(isScheduleOrNotificationQuery('Lịch sử chỉnh sửa hồ sơ xem ở đâu?')).toBe(false);
  });
});
