import { resolve } from 'node:path';

import { query } from '../../test/helpers/workspace';
import type { AuthUser } from '../auth/auth.types';
import { AiAgentToolsService } from './ai-agent-tools.service';
import { AiAssistantService } from './ai-assistant.service';
import { AiCacheService } from './ai-cache.service';
import { filterPermittedGuides, matchGuidesByTopic } from './ai-knowledge.data';
import { AiKnowledgeBaseService } from './ai-knowledge-base.service';
import { AiLocalFallbackService } from './ai-local-fallback.service';
import { AiWarmupService } from './ai-warmup.service';

const studentUser: AuthUser = {
  createdAt: null,
  email: 'sv-bench@student.iuh.edu.vn',
  facultyCodes: ['FIT'],
  id: 'sv-bench-1',
  institutionalCode: '21000099',
  majorCodes: ['SE'],
  name: 'Sinh viên Benchmark',
  permissions: ['ACHIEVEMENT_READ', 'ACHIEVEMENT_CREATE'],
  programIds: [],
  roleCodes: ['STUDENT'],
};

const staffUser: AuthUser = {
  createdAt: null,
  email: 'gv-bench@iuh.edu.vn',
  facultyCodes: ['FIT'],
  id: 'gv-bench-1',
  institutionalCode: 'GV099',
  majorCodes: ['SE'],
  name: 'Giảng viên Benchmark',
  permissions: ['PROGRAM_READ', 'PROGRAM_CYCLE_READ', 'CRITERIA_READ', 'SYSTEM_CONFIG_READ'],
  programIds: ['prog-1'],
  roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
};

describe('AI Assistant Benchmark: RAG Accuracy, Hybrid Cache, Tuning & Warm-up', () => {
  const kbDir = resolve(__dirname, '../../knowledge-base');
  const configService = {
    get: jest.fn((key: string) => (key === 'AI_KNOWLEDGE_DIR' ? kbDir : undefined)),
  };
  const systemConfigService = {
    getConfig: jest.fn().mockResolvedValue({
      assistantConfig: {
        assistantName: 'Trợ lý ảo KSTN IUH',
        enabled: true,
        knowledgeDocuments: [],
        modelOverride: 'qwen2.5:7b-instruct-q4_K_M',
        systemInstructions: 'Ưu tiên hướng dẫn chính xác từng bước.',
        temperature: 0.15,
      },
      staffGuide: '',
      studentGuide: '',
    }),
    registerUpdateListener: jest.fn().mockReturnValue(() => {}),
  };

  it('retrieves accurate knowledge chunks across all KSTN domains and enforces audience isolation', async () => {
    const cacheService = new AiCacheService(configService as never);
    const kb = new AiKnowledgeBaseService(
      configService as never,
      systemConfigService as never,
      cacheService,
    );

    const warmupStart = performance.now();
    const totalChunks = await kb.warmup();
    const warmupMs = performance.now() - warmupStart;
    expect(totalChunks).toBeGreaterThanOrEqual(20);
    expect(warmupMs).toBeLessThan(2000);

    const staffCases: Array<{ expectedSource: string; expectedSubstring: string; query: string }> =
      [
        {
          expectedSource: '02-giang-vien-can-bo-nghiep-vu.md',
          expectedSubstring: 'KHÔNG tạo đợt mới',
          query:
            'Giải thích chi tiết cách làm đúng ở Bước 1/3 "Mở danh sách Đợt xét duyệt" trong "Quy trình thẩm định & chấm điểm hồ sơ"',
        },
        {
          expectedSource: '05-can-bo-tieu-chi-thu-vien-mau-to-chuc.md',
          expectedSubstring: 'ma trận',
          query: 'Hệ thống hỗ trợ 3 phương pháp tính điểm tự động nào cho bộ tiêu chí?',
        },
        {
          expectedSource: '06-can-bo-quan-tri-cau-hinh-seo-tro-ly-ao.md',
          expectedSubstring: 'SMTP',
          query: 'Cấu hình Máy chủ Email SMTP và 4 tab Thông tin hệ thống ở đâu?',
        },
        {
          expectedSource: '07-tien-ich-ca-nhan-chat-thong-bao-giao-dien.md',
          expectedSubstring: 'Lịch',
          query: 'Thanh tiện ích cá nhân bên phải Lịch Ghi chú Nhiệm vụ hoạt động thế nào?',
        },
      ];

    const searchStart = performance.now();
    for (const tc of staffCases) {
      const hits = await kb.search(staffUser, tc.query, 3);
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((h) => h.source === tc.expectedSource)).toBe(true);
      expect(
        hits.some((h) =>
          `${h.heading} ${h.excerpt}`.toLowerCase().includes(tc.expectedSubstring.toLowerCase()),
        ),
      ).toBe(true);
    }
    const avgSearchMs = (performance.now() - searchStart) / staffCases.length;
    expect(avgSearchMs).toBeLessThan(50);

    // Student retrieval accuracy + strict isolation from staff-only manuals
    const studentHits = await kb.search(
      studentUser,
      'Kho thành tích cá nhân tối đa 20 mục và quy định tệp minh chứng',
      3,
    );
    expect(studentHits.some((h) => h.source === '01-sinh-vien-quy-trinh-ho-so.md')).toBe(true);

    const leakedHits = await kb.search(
      studentUser,
      'Cấu hình Máy chủ Email SMTP và ma trận phân quyền vai trò quản trị',
      3,
    );
    expect(
      leakedHits.some((h) => h.source.includes('can-bo') || h.source.includes('giang-vien')),
    ).toBe(false);

    // Noise filtering via minScore
    const gibberishHits = await kb.search(studentUser, 'xyzqwerty plmokn ijbuhv', 3);
    expect(gibberishHits).toEqual([]);
  });

  it('routes Spotlight Tour review-application step to review_application instead of manage_cycle', () => {
    const permitted = filterPermittedGuides(staffUser);
    const matched = matchGuidesByTopic(
      permitted,
      'Giải thích chi tiết cách làm đúng ở Bước 1/3 "Mở danh sách Đợt xét duyệt" trong "Quy trình thẩm định & chấm điểm hồ sơ"',
    );
    expect(matched[0]?.topic).toBe('review_application');
  });

  it('caches static Q&A / Spotlight Tour replies, skips cache for personal queries, and wires hyperparameters', async () => {
    const cacheService = new AiCacheService(configService as never);
    const kb = new AiKnowledgeBaseService(
      configService as never,
      systemConfigService as never,
      cacheService,
    );
    const toolsService = new AiAgentToolsService(
      systemConfigService as never,
      {
        getAdmissionCycles: jest.fn().mockResolvedValue([]),
        getMyApplications: jest.fn().mockResolvedValue([]),
      } as never,
      { listMine: jest.fn().mockResolvedValue([]) } as never,
      { getMyClass: jest.fn().mockResolvedValue({ class: null, program: null }) } as never,
      { list: jest.fn().mockResolvedValue([]) } as never,
      { listPrograms: jest.fn().mockResolvedValue([]) } as never,
      { listCycles: jest.fn().mockResolvedValue([]) } as never,
      {
        getReviewerApplicationStats: jest
          .fn()
          .mockResolvedValue({ byCycle: [], byStatus: {}, total: 0 }),
      } as never,
      { getUnreadCount: jest.fn().mockResolvedValue(0) } as never,
      kb,
    );
    const fallbackService = new AiLocalFallbackService(toolsService);
    const messageModel = {
      create: jest.fn((doc: Record<string, unknown>) => ({
        ...doc,
        createdAt: new Date('2026-11-20T06:00:00.000Z'),
        toObject: () => ({ ...doc, createdAt: new Date('2026-11-20T06:00:00.000Z') }),
      })),
      find: jest.fn().mockReturnValue(query([])),
      findOne: jest.fn().mockReturnValue(query(null)),
    };
    const providerClient = {
      getStatusInfo: jest.fn(),
      runWithFallback: jest.fn().mockResolvedValue({
        content: 'Thầy/Cô vào mục Đợt xét duyệt và nhấn trực tiếp vào tên đợt đang diễn ra.',
        model: 'qwen2.5:7b-instruct-q4_K_M',
        provider: 'ollama',
      }),
      warmupOllama: jest.fn().mockResolvedValue(true),
    };

    const service = new AiAssistantService(
      messageModel as never,
      toolsService,
      providerClient as never,
      fallbackService,
      systemConfigService as never,
      cacheService,
    );

    const staticTourPrompt =
      'Giải thích chi tiết cách làm đúng ở Bước 1/3 "Mở danh sách Đợt xét duyệt" (Menu Đợt xét duyệt) trong "Quy trình thẩm định & chấm điểm hồ sơ".';

    // 1st call: cold miss -> calls LLM with wired hyperparameters
    await service.sendMessage(staffUser, {
      clientMessageId: '10000000-0000-4000-8000-000000000001',
      content: staticTourPrompt,
    });
    expect(providerClient.runWithFallback).toHaveBeenCalledTimes(1);
    expect(providerClient.runWithFallback).toHaveBeenCalledWith(
      expect.objectContaining({
        customInstructions: 'Ưu tiên hướng dẫn chính xác từng bước.',
        modelOverride: 'qwen2.5:7b-instruct-q4_K_M',
        temperature: 0.15,
      }),
    );

    // 2nd call: hybrid cache HIT -> skips LLM completely
    const hitStart = performance.now();
    const cachedReply = await service.sendMessage(staffUser, {
      clientMessageId: '10000000-0000-4000-8000-000000000002',
      content: staticTourPrompt,
    });
    const hitMs = performance.now() - hitStart;
    expect(providerClient.runWithFallback).toHaveBeenCalledTimes(1);
    expect(cachedReply.assistantMessage.toolsUsed).toContain('redis_qa_cache');
    expect(hitMs).toBeLessThan(100);

    // Cache invalidation forces fresh LLM call
    await kb.invalidate();
    await service.sendMessage(staffUser, {
      clientMessageId: '10000000-0000-4000-8000-000000000003',
      content: staticTourPrompt,
    });
    expect(providerClient.runWithFallback).toHaveBeenCalledTimes(2);

    // Personalized / live status query MUST NEVER be served from static cache
    expect(cacheService.isStaticCacheableQuery('Kiểm tra trạng thái hồ sơ của tôi', 0)).toBe(false);
    expect(cacheService.isStaticCacheableQuery('Thống kê bao nhiêu hồ sơ chờ duyệt', 0)).toBe(
      false,
    );

    // Warm-up service runs KB + Ollama warm-up cleanly
    const warmup = new AiWarmupService(configService as never, kb, providerClient as never);
    await warmup.runWarmup();
    expect(providerClient.warmupOllama).toHaveBeenCalledTimes(1);
  });
});
