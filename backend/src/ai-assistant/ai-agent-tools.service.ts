import { Injectable, Logger } from '@nestjs/common';

import type { StudentApplicationResponse } from '../achievements/achievement.types';
import { ReviewerScopeService } from '../achievements/services/reviewer-scope.service';
import { StudentAchievementService } from '../achievements/services/student-achievement.service';
import { StudentApplicationQueryService } from '../achievements/services/student-application-query.service';
import type { AuthUser } from '../auth/auth.types';
import { ChatDirectoryService } from '../chat/chat-directory.service';
import { ProgramCyclesService } from '../cycles/program-cycles.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ProgramClassesService } from '../program-classes/program-classes.service';
import { ProgramsService } from '../programs/programs.service';
import { SystemConfigService } from '../system-config/system-config.service';
import type {
  AiSuggestedAction,
  AiToolDeclaration,
  AiToolExecutionResult,
} from './ai-assistant.types';
import {
  type AppGuideEntry,
  filterPermittedGuides,
  ROLE_DISPLAY_LABELS,
} from './ai-knowledge.data';
import { AiKnowledgeBaseService } from './ai-knowledge-base.service';
import { resolveVisualGuideForEntry } from './ai-visual-guides.data';

function normalizeVietnamese(text: string): string {
  return text.replaceAll(/[Đđ]/g, 'd').normalize('NFD').replaceAll(/[\u0300-\u036f]/g, '').toLowerCase();
}

function truncateText(text: string | null | undefined, maxLength: number): string | null {
  if (!text) {
    return null;
  }
  const clean = text.trim();
  return clean.length > maxLength ? `${clean.slice(0, maxLength)}...` : clean;
}

function extractCollectionItems<T>(raw: T[] | { items: T[] } | null | undefined): T[] {
  if (!raw) {
    return [];
  }
  return Array.isArray(raw) ? raw : raw.items;
}

interface StaffProgramItem {
  code?: string;
  entryCohortCode?: string;
  id?: string;
  name?: string;
  status?: string;
}

interface StaffCycleItem {
  applicationEndAt?: string | null;
  intakePaused?: boolean;
  name?: string;
  programId?: string;
  proposal?: { status?: string } | null;
  reviewEndAt?: string | null;
  status?: string;
  type?: string;
}

@Injectable()
export class AiAgentToolsService {
  private readonly logger = new Logger(AiAgentToolsService.name);

  constructor(
    private readonly systemConfigService: SystemConfigService,
    private readonly studentApplications: StudentApplicationQueryService,
    private readonly studentAchievements: StudentAchievementService,
    private readonly programClassesService: ProgramClassesService,
    private readonly chatDirectory: ChatDirectoryService,
    private readonly programsService: ProgramsService,
    private readonly cyclesService: ProgramCyclesService,
    private readonly reviewerScope: ReviewerScopeService,
    private readonly notificationsService: NotificationsService,
    private readonly knowledgeBaseService: AiKnowledgeBaseService,
  ) {}

  getDeclarations(user: AuthUser): AiToolDeclaration[] {
    const isStudent = user.roleCodes.includes('STUDENT');
    const tools: AiToolDeclaration[] = [
      {
        description:
          'Lấy thông tin cẩm nang hướng dẫn sử dụng hệ thống KSTN (sinh viên hoặc cán bộ/giảng viên), quy định nộp minh chứng (dung lượng tối đa, định dạng file) và thông tin liên hệ hỗ trợ.',
        name: 'get_system_guide_and_rules',
        parameters: {
          properties: {},
          type: 'object',
        },
      },
      {
        description:
          'Lấy thông tin vai trò, phạm vi khoa/ngành/chương trình và danh sách các trang/chức năng mà người dùng hiện tại có quyền truy cập.',
        name: 'get_my_profile_and_permissions',
        parameters: {
          properties: {},
          type: 'object',
        },
      },
      {
        description:
          'Tra cứu hướng dẫn thao tác từng bước và đường dẫn điều hướng chính xác trong ứng dụng KSTN theo chủ đề hoặc câu hỏi (nộp hồ sơ, bổ sung minh chứng, thành tích, lớp học, mở đợt, chấm điểm, phân quyền, cấu hình...).',
        name: 'get_app_navigation_guide',
        parameters: {
          properties: {
            topic: {
              description:
                'Từ khóa hoặc chủ đề cần hướng dẫn (ví dụ: bo sung minh chung, kho thanh tich, cham diem, mo dot xet duyet, xep lop).',
              type: 'string',
            },
          },
          type: 'object',
        },
      },
      {
        description:
          'Tìm kiếm trong bộ tài liệu kiến thức và FAQ KSTN (tài liệu hướng dẫn chi tiết cho sinh viên, giảng viên, quy định kho thành tích, tiêu chí TIERS/LINEAR/MATRIX, quy trình trình duyệt danh sách trúng tuyển, lỗi thường gặp).',
        name: 'search_knowledge_base',
        parameters: {
          properties: {
            query: {
              description: 'Câu hỏi hoặc từ khóa cần tra cứu trong bộ tài liệu nghiệp vụ KSTN.',
              type: 'string',
            },
          },
          required: ['query'],
          type: 'object',
        },
      },
    ];

    if (isStudent) {
      tools.push({
        description:
          'Tra cứu dữ liệu thực tế của sinh viên đang đăng nhập: các đợt xét tuyển đang mở phù hợp, trạng thái hồ sơ xét tuyển (kể cả tiêu chí cần bổ sung và nhận xét của giảng viên), số lượng thành tích trong kho (tối đa 20), thông tin lớp KSTN đã công bố và điều phối viên phụ trách.',
        name: 'get_student_status',
        parameters: {
          properties: {},
          type: 'object',
        },
      });
    } else {
      tools.push({
        description:
          'Tra cứu tổng quan dữ liệu thực tế thuộc phạm vi phụ trách của giảng viên/cán bộ: số chương trình, đợt xét duyệt đang mở/chờ, thống kê hồ sơ theo trạng thái (PENDING, NEEDS_SUPPLEMENT, APPROVED, REJECTED) và số thông báo chưa đọc.',
        name: 'get_staff_workspace_overview',
        parameters: {
          properties: {},
          type: 'object',
        },
      });
    }

    return tools;
  }

  async executeTool(
    user: AuthUser,
    toolName: string,
    args: Record<string, unknown> = {},
  ): Promise<AiToolExecutionResult> {
    switch (toolName) {
      case 'get_system_guide_and_rules':
        return this.runSystemGuideTool(user);
      case 'get_my_profile_and_permissions':
        return this.runProfileTool(user);
      case 'get_app_navigation_guide':
        return this.runNavigationGuideTool(
          user,
          typeof args.topic === 'string' ? args.topic : undefined,
        );
      case 'search_knowledge_base':
        return this.runKnowledgeSearchTool(
          user,
          typeof args.query === 'string' ? args.query : '',
        );
      case 'get_student_status':
        return this.runStudentStatusTool(user);
      case 'get_staff_workspace_overview':
        return this.runStaffOverviewTool(user);
      default:
        return {
          data: { error: `Công cụ "${toolName}" không tồn tại hoặc không được phép gọi.` },
          name: toolName,
        };
    }
  }

  private async runSystemGuideTool(user: AuthUser): Promise<AiToolExecutionResult> {
    const config = await this.systemConfigService.getConfig();
    const isStudent = user.roleCodes.includes('STUDENT');
    const guideText = isStudent ? config.studentGuide : config.staffGuide;

    return {
      data: {
        address: config.address,
        admissionFanpageUrl: config.admissionFanpageUrl || null,
        admissionHandbookUrl: config.admissionHandbookUrl || null,
        admissionZaloGroupUrl: config.admissionZaloGroupUrl || null,
        allowedEvidenceExtensions: config.allowedEvidenceExtensions || 'pdf,png,jpg,jpeg',
        announcementBanner: config.announcementEnabled ? config.announcementBanner : null,
        contactEmail: config.contactEmail,
        contactPhone: config.contactPhone,
        facultyName: config.facultyName,
        guideMarkdown: truncateText(guideText, 3500),
        institutionName: config.institutionName,
        maxEvidenceFileSizeMb: config.maxEvidenceFileSizeMb ?? 10,
        systemName: config.systemName,
      },
      name: 'get_system_guide_and_rules',
    };
  }

  private runProfileTool(user: AuthUser): AiToolExecutionResult {
    const primaryRole = user.roleCodes[0] ?? 'STUDENT';
    const permittedGuides = filterPermittedGuides(user).map((guide) => ({
      href: guide.href,
      label: guide.label,
      summary: guide.summary,
    }));

    return {
      data: {
        facultyCodes: user.facultyCodes ?? [],
        institutionalCode: user.institutionalCode,
        majorCodes: user.majorCodes ?? [],
        name: user.name,
        permittedRoutes: permittedGuides,
        programIdsCount: user.programIds?.length ?? 0,
        roleCodes: user.roleCodes,
        roleLabel: ROLE_DISPLAY_LABELS[primaryRole] ?? primaryRole,
      },
      name: 'get_my_profile_and_permissions',
    };
  }

  private runNavigationGuideTool(user: AuthUser, topic?: string): AiToolExecutionResult {
    const permitted = filterPermittedGuides(user);
    const matched = this.matchGuidesByTopic(permitted, topic);
    const chosen = matched.length > 0 ? matched.slice(0, 4) : permitted.slice(0, 5);
    const topEntry = matched[0];
    const visualGuide = topEntry
      ? resolveVisualGuideForEntry(topEntry.topic, topEntry.audience)
      : null;

    return {
      data: {
        guides: chosen.map((item) => ({
          href: item.href,
          label: item.label,
          steps: item.steps,
          summary: item.summary,
          topic: item.topic,
        })),
      },
      name: 'get_app_navigation_guide',
      suggestedActions: chosen.slice(0, 3).map((item) => ({
        href: item.href,
        label: `Mở ${item.label}`,
      })),
      visualGuide,
    };
  }

  private async runKnowledgeSearchTool(
    user: AuthUser,
    query: string,
  ): Promise<AiToolExecutionResult> {
    const hits = await this.knowledgeBaseService.search(user, query, 3);
    return {
      data: {
        hits,
        totalHits: hits.length,
      },
      name: 'search_knowledge_base',
    };
  }

  private matchGuidesByTopic(guides: AppGuideEntry[], topic?: string): AppGuideEntry[] {
    if (!topic?.trim()) {
      return [];
    }
    const normalized = normalizeVietnamese(topic);
    const tokens = normalized.split(/\s+/).filter((token) => token.length >= 2);

    return guides
      .map((entry) => {
        const haystack = normalizeVietnamese(
          `${entry.topic} ${entry.label} ${entry.summary} ${entry.keywords.join(' ')}`,
        );
        const score = tokens.reduce(
          (acc, token) => acc + (haystack.includes(token) ? 1 : 0),
          0,
        );
        return { entry, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.entry);
  }

  private async runStudentStatusTool(user: AuthUser): Promise<AiToolExecutionResult> {
    if (!user.roleCodes.includes('STUDENT')) {
      return {
        data: { error: 'Công cụ này chỉ dành cho tài khoản sinh viên.' },
        name: 'get_student_status',
      };
    }

    const [cycles, applications, achievements, classInfo, coordinators, unreadNotifications] =
      await Promise.all([
        this.safeCall(() => this.studentApplications.getAdmissionCycles(user), []),
        this.safeCall(() => this.studentApplications.getMyApplications(user), []),
        this.safeCall(() => this.studentAchievements.listMine(user), []),
        this.safeCall(() => this.programClassesService.getMyClass(user), null),
        this.safeCall(() => this.chatDirectory.list(user), []),
        this.safeCall(() => this.notificationsService.getUnreadCount(user), 0),
      ]);

    const actions: AiSuggestedAction[] = [];
    if (cycles.length > 0) {
      actions.push({ href: '/dashboard/cycles', label: 'Xem đợt xét tuyển' });
    }
    if (applications.length > 0) {
      actions.push({ href: '/dashboard/applications', label: 'Mở hồ sơ xét tuyển' });
    }
    if (classInfo?.class) {
      actions.push({ href: '/dashboard/my-class', label: 'Xem lớp của tôi' });
    } else if (actions.length < 3) {
      actions.push({ href: '/dashboard/achievements', label: 'Kho thành tích' });
    }

    return {
      data: {
        achievementWarehouse: {
          approvedCount: achievements.filter((item) => item.status === 'APPROVED').length,
          draftCount: achievements.filter((item) => item.status === 'DRAFT').length,
          maxQuota: 20,
          pendingCount: achievements.filter((item) => item.status === 'PENDING').length,
          totalInWarehouse: achievements.length,
        },
        applications: applications.slice(0, 8).map((app) => this.summarizeStudentApplication(app)),
        assignedCoordinators: coordinators.slice(0, 5).map((peer) => ({
          email: peer.email,
          name: peer.name,
          programNames: peer.programNames,
        })),
        myClass: classInfo?.class
          ? {
              classCode: classInfo.class.code,
              className: classInfo.class.name,
              programName: classInfo.program?.name ?? null,
            }
          : null,
        openCycles: cycles.slice(0, 8).map((cycle) => ({
          applicationEndAt: cycle.applicationEndAt,
          applicationStartAt: cycle.applicationStartAt,
          id: cycle.id,
          intakePaused: cycle.intakePaused,
          name: cycle.name,
          programName: cycle.programName ?? null,
          roundNumber: cycle.roundNumber,
          type: cycle.type,
        })),
        unreadNotificationsCount: unreadNotifications,
      },
      name: 'get_student_status',
      suggestedActions: actions.slice(0, 3),
    };
  }

  private summarizeStudentApplication(app: StudentApplicationResponse) {
    const supplementItems: Array<{ criterionCode: string; comment: string | null }> = [];
    for (const selection of app.selections ?? []) {
      for (const item of selection.items ?? []) {
        const reviewStatus = typeof item.reviewStatus === 'string' ? item.reviewStatus : '';
        if (reviewStatus === 'NEEDS_SUPPLEMENT' || reviewStatus === 'REJECTED') {
          supplementItems.push({
            comment: truncateText(
              typeof item.reviewerComment === 'string' ? item.reviewerComment : null,
              200,
            ),
            criterionCode: selection.criterionCode,
          });
        }
      }
    }

    return {
      attemptNumber: app.attemptNumber,
      canEdit: app.canEdit,
      canSubmit: app.canSubmit,
      cycleName: app.cycleName ?? null,
      decisionReason: truncateText(app.decisionReason, 240),
      hasSubmittedSuccessfully: app.hasSubmittedSuccessfully,
      itemsNeedingAttention: supplementItems.slice(0, 5),
      programName: app.programName ?? null,
      requiresCriteriaResubmission: app.requiresCriteriaResubmission,
      resubmitCount: app.resubmitCount,
      status: app.status,
      submittedAt: app.submittedAt,
      totalScore: app.totalScore ?? 0,
    };
  }

  private async runStaffOverviewTool(user: AuthUser): Promise<AiToolExecutionResult> {
    if (user.roleCodes.includes('STUDENT')) {
      return {
        data: { error: 'Công cụ này chỉ dành cho giảng viên và cán bộ quản lý.' },
        name: 'get_staff_workspace_overview',
      };
    }

    const permSet = new Set(user.permissions ?? []);
    const isSysAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const canReadPrograms = isSysAdmin || permSet.has('PROGRAM_READ');
    const canReadCycles = isSysAdmin || permSet.has('PROGRAM_CYCLE_READ');

    const [programsRaw, cyclesRaw, appStats, unreadNotifications] = await Promise.all([
      canReadPrograms ? this.safeCall(() => this.programsService.listPrograms(user, {}), []) : [],
      canReadCycles ? this.safeCall(() => this.cyclesService.listCycles(user, {}), []) : [],
      canReadCycles
        ? this.safeCall(() => this.reviewerScope.getReviewerApplicationStats(user, {}), {
            byCycle: [],
            byStatus: {},
            total: 0,
          })
        : { byCycle: [], byStatus: {}, total: 0 },
      this.safeCall(() => this.notificationsService.getUnreadCount(user), 0),
    ]);

    const programs = extractCollectionItems(programsRaw as StaffProgramItem[] | { items: StaffProgramItem[] });
    const cycles = extractCollectionItems(cyclesRaw as StaffCycleItem[] | { items: StaffCycleItem[] });
    const programNameById = new Map(
      programs
        .filter((p) => Boolean(p.id && p.name))
        .map((p) => [String(p.id), String(p.name)]),
    );

    const actions: AiSuggestedAction[] = [];
    if (canReadCycles) {
      actions.push({ href: '/dashboard/admission-cycles', label: 'Mở đợt xét duyệt' });
      actions.push({ href: '/dashboard/applications', label: 'Mở hồ sơ xét duyệt' });
    }
    if (canReadPrograms) {
      actions.push({ href: '/dashboard/programs', label: 'Danh sách chương trình' });
    }

    return {
      data: {
        applicationStats: appStats,
        cyclesSummary: {
          draftCount: cycles.filter((c) => c.status === 'DRAFT').length,
          endedCount: cycles.filter((c) => c.status === 'ENDED').length,
          inProgressCount: cycles.filter((c) => c.status === 'IN_PROGRESS').length,
          recentCycles: cycles.slice(0, 8).map((c) => ({
            applicationEndAt: c.applicationEndAt ?? null,
            intakePaused: c.intakePaused ?? false,
            name: c.name ?? null,
            programName: c.programId ? (programNameById.get(c.programId) ?? null) : null,
            proposalStatus: c.proposal?.status ?? null,
            reviewEndAt: c.reviewEndAt ?? null,
            status: c.status ?? null,
            type: c.type ?? null,
          })),
          total: cycles.length,
        },
        programsSummary: {
          activeCount: programs.filter((p) => p.status === 'ACTIVE').length,
          recentPrograms: programs.slice(0, 8).map((p) => ({
            code: p.code ?? null,
            entryCohortCode: p.entryCohortCode ?? null,
            name: p.name ?? null,
            status: p.status ?? null,
          })),
          total: programs.length,
        },
        unreadNotificationsCount: unreadNotifications,
      },
      name: 'get_staff_workspace_overview',
      suggestedActions: actions.slice(0, 3),
    };
  }

  private async safeCall<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      this.logger.warn(
        `Agent tool helper call failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return fallback;
    }
  }
}
