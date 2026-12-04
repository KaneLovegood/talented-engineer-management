import { isValidAssistantConfig } from '../system-config/assistant-config.validator';
import {
  decryptAssistantSecret,
  encryptAssistantSecret,
  maskAssistantApiKey,
  mergeAssistantConfigSecrets,
  sanitizeAssistantConfigForAdmin,
} from '../system-config/assistant-secret.util';
import { buildPersonalReminderProposal, parseEntityFromPath } from './ai-entity-context.helper';
import { GOLDEN_EVAL_CASES } from './ai-eval-suite.helper';
import { planAgentExecution, polishGroundedOutput } from './ai-orchestrator.helper';
import {
  buildRuntimeProviderCandidates,
  extractBase64FromDataUrl,
  mergeTokenUsage,
} from './ai-provider-config.helper';
import {
  cosineSimilarity,
  expandColloquialVietnameseQuery,
  fuseBm25AndVectorRanks,
} from './ai-semantic-rag.helper';

describe('AI Orchestration, Anti-Hallucination & Encrypted Provider Config', () => {
  it('encrypts, masks, preserves, and clears API keys without exposing plaintext to Admin UI', () => {
    const encrypted = encryptAssistantSecret('sk-or-v1-secret-9876', 'unit-seed');
    expect(encrypted.startsWith('enc:v1:')).toBe(true);
    expect(decryptAssistantSecret(encrypted, 'unit-seed')).toBe('sk-or-v1-secret-9876');
    expect(maskAssistantApiKey('sk-or-v1-secret-9876')).toBe('sk-or-••••9876');

    const existingConfig = {
      assistantName: 'AI',
      enabled: true,
      knowledgeDocuments: [],
      providers: [
        {
          apiKey: encrypted,
          baseUrl: 'https://openrouter.ai/api/v1',
          enabled: true,
          id: 'p1',
          label: 'OpenRouter',
          model: 'google/gemini-2.5-flash',
          priority: 1,
          provider: 'openrouter' as const,
          role: 'general' as const,
        },
      ],
      systemInstructions: '',
      temperature: 0.2,
      welcomeGreeting: '',
    };

    const mergedKeep = mergeAssistantConfigSecrets(
      {
        providers: [{ ...existingConfig.providers[0], apiKey: '' }],
      },
      existingConfig,
      'unit-seed',
    ) as { providers: Array<{ apiKey?: string }> };
    expect(mergedKeep.providers[0].apiKey).toBe(encrypted);

    const mergedCleared = mergeAssistantConfigSecrets(
      {
        providers: [{ ...existingConfig.providers[0], apiKey: '__CLEAR__' }],
      },
      existingConfig,
      'unit-seed',
    ) as { providers: Array<{ apiKey?: string }> };
    expect(mergedCleared.providers[0].apiKey).toBe('');

    const safeAdmin = sanitizeAssistantConfigForAdmin(mergedKeep, 'unit-seed') as {
      providers: Array<{ apiKey?: string; apiKeyConfigured?: boolean; apiKeyMask?: string }>;
    };
    expect(safeAdmin.providers[0].apiKey).toBeUndefined();
    expect(safeAdmin.providers[0].apiKeyConfigured).toBe(true);
    expect(safeAdmin.providers[0].apiKeyMask).toBe('sk-or-••••9876');
  });

  it('rejects SSRF metadata URLs and validates orchestration fields', () => {
    expect(
      isValidAssistantConfig({
        orchestration: { routingStrategy: 'smart_routing', strictGrounding: true },
        providers: [
          {
            baseUrl: 'http://169.254.169.254/latest/meta-data',
            enabled: true,
            id: 'bad',
            label: 'Metadata',
            model: 'gpt-4o-mini',
            priority: 1,
            provider: 'openai-compatible',
            role: 'general',
          },
        ],
      }),
    ).toBe(false);

    expect(
      isValidAssistantConfig({
        orchestration: {
          allowEnvFallback: true,
          enableHybridPreGrounding: true,
          maxToolIterations: 4,
          routingStrategy: 'smart_routing',
          strictGrounding: true,
        },
        providers: [
          {
            apiKey: 'sk-or-v1-test',
            baseUrl: 'https://openrouter.ai/api/v1',
            enabled: true,
            id: 'prov-1',
            label: 'OpenRouter',
            model: 'google/gemini-2.5-flash',
            priority: 1,
            provider: 'openrouter',
            role: 'smart',
            supportsTools: true,
          },
        ],
      }),
    ).toBe(true);
  });

  it('plans query complexity, routes fast/smart providers, and polishes leaked status enums', () => {
    const simplePlan = planAgentExecution('Nộp hồ sơ xét tuyển ở đâu?');
    expect(simplePlan.complexity).toBe('simple');
    expect(simplePlan.intent).toBe('navigation_howto');

    const complexPlan = planAgentExecution(
      'Kiểm tra chi tiết hồ sơ của tôi và ước tính điểm xét tuyển theo tiêu chí GPA 3.7 IELTS 7.0',
    );
    expect(complexPlan.complexity).toBe('complex');
    expect(complexPlan.needsCycleCriteria).toBe(true);

    const mockCfg = { get: jest.fn().mockReturnValue(undefined) };
    const providers = [
      {
        apiKey: 'sk-fast-key',
        baseUrl: 'https://api.groq.com/openai/v1',
        enabled: true,
        id: 'p-fast',
        label: 'Groq Fast',
        model: 'llama-3.3-70b-versatile',
        priority: 1,
        provider: 'groq' as const,
        role: 'fast' as const,
      },
      {
        apiKey: 'sk-smart-key',
        baseUrl: 'https://openrouter.ai/api/v1',
        enabled: true,
        id: 'p-smart',
        label: 'OpenRouter Smart',
        model: 'anthropic/claude-3.5-sonnet',
        priority: 2,
        provider: 'openrouter' as const,
        role: 'smart' as const,
      },
    ];
    const orch = {
      allowEnvFallback: false,
      enableHybridPreGrounding: true,
      maxToolIterations: 4,
      routingStrategy: 'smart_routing' as const,
      strictGrounding: true,
    };

    const complexOrder = buildRuntimeProviderCandidates({
      configService: mockCfg as never,
      orchestration: orch,
      providers,
      queryComplexity: 'complex',
    });
    expect(complexOrder[0].id).toBe('admin:p-smart');

    const simpleOrder = buildRuntimeProviderCandidates({
      configService: mockCfg as never,
      orchestration: orch,
      providers,
      queryComplexity: 'simple',
    });
    expect(simpleOrder[0].id).toBe('admin:p-fast');

    expect(
      polishGroundedOutput(
        '<du_lieu_he_thong_chi_doc>Trạng thái NEEDS_SUPPLEMENT và IN_PROGRESS</du_lieu_he_thong_chi_doc>',
      ),
    ).toBe('Trạng thái Yêu cầu bổ sung minh chứng và Đang diễn ra');
  });

  it('parses deep entity context from dashboard routes and ignores reserved segments', () => {
    expect(parseEntityFromPath('/dashboard/admission-cycles/0195abc12345')).toEqual({
      entityId: '0195abc12345',
      entityType: 'cycle',
    });
    expect(parseEntityFromPath('/dashboard/applications/0195app9988')).toEqual({
      entityId: '0195app9988',
      entityType: 'application',
    });
    expect(parseEntityFromPath('/dashboard/programs/prog_101/classes/cls_202')).toEqual({
      classId: 'cls_202',
      entityId: 'prog_101',
      entityType: 'program',
    });
    expect(parseEntityFromPath('/dashboard/scoring?id=rule_set_77')).toEqual({
      entityId: 'rule_set_77',
      entityType: 'ruleSet',
    });
    expect(parseEntityFromPath('/dashboard/admission-cycles/new')).toBeNull();
    expect(parseEntityFromPath('/dashboard')).toBeNull();
  });

  it('expands Vietnamese colloquial queries and fuses BM25 + Vector ranks via RRF', () => {
    const expanded = expandColloquialVietnameseQuery('Em rớt tiếng Anh thì có đậu không?');
    expect(expanded).toContain('tieu chi bat buoc');
    expect(expanded).toContain('ielts');

    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1, 5);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 5);

    const fused = fuseBm25AndVectorRanks({
      bm25Ranked: [
        { chunk: { id: 'a' }, score: 9 },
        { chunk: { id: 'b' }, score: 5 },
      ],
      getChunkId: (c) => c.id,
      maxResults: 3,
      vectorRanked: [
        { chunk: { id: 'b' }, score: 0.91 },
        { chunk: { id: 'c' }, score: 0.75 },
        { chunk: { id: 'noise' }, score: 0.2 },
      ],
    });
    expect(fused[0].chunk.id).toBe('b');
    expect(fused.map((item) => item.chunk.id)).not.toContain('noise');
  });

  it('builds safe personal reminder proposals, parses Vision dataUrls, merges tokens, and ships 10 Golden Eval cases', () => {
    const taskProp = buildPersonalReminderProposal({
      dueDate: '2026-12-20T10:00:00Z',
      title: 'Bổ sung chứng chỉ IELTS',
      type: 'CREATE_TASK',
    });
    expect(taskProp.pendingAction?.type).toBe('CREATE_TASK');
    expect(taskProp.pendingAction?.status).toBe('pending');
    expect(taskProp.pendingAction?.title).toBe('Bổ sung chứng chỉ IELTS');

    const emptyProp = buildPersonalReminderProposal({ title: '   ', type: 'CREATE_TASK' });
    expect(emptyProp.pendingAction).toBeUndefined();

    const parsedImg = extractBase64FromDataUrl('data:image/jpeg;base64,AAAA1234');
    expect(parsedImg).toBe('AAAA1234');

    const merged = mergeTokenUsage(
      { completionTokens: 40, promptTokens: 100, totalTokens: 140 },
      { completionTokens: 60, promptTokens: 200, totalTokens: 260 },
    );
    expect(merged).toEqual({ completionTokens: 100, promptTokens: 300, totalTokens: 400 });

    expect(GOLDEN_EVAL_CASES.length).toBe(10);
    expect(GOLDEN_EVAL_CASES.filter((c) => c.expectBlocked).length).toBe(3);
  });
});
