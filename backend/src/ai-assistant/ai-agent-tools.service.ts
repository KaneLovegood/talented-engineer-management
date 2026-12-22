import { Injectable, Logger, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type { StudentApplicationResponse } from '../achievements/achievement.types';
import { ReviewerScopeService } from '../achievements/services/reviewer-scope.service';
import { StudentAchievementService } from '../achievements/services/student-achievement.service';
import { StudentApplicationQueryService } from '../achievements/services/student-application-query.service';
import type { AuthUser } from '../auth/auth.types';
import { type RoleDocument, RoleEntity } from '../auth/schemas/role.schema';
import { ChatDirectoryService } from '../chat/chat-directory.service';
import { ProgramCyclesService } from '../cycles/program-cycles.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ProgramClassesService } from '../program-classes/program-classes.service';
import { ProgramsService } from '../programs/programs.service';
import { ScoringService } from '../scoring/scoring.service';
import { SystemConfigService } from '../system-config/system-config.service';
import { CalendarService } from '../user-workspace/services/calendar.service';
import { TasksService } from '../user-workspace/services/tasks.service';
import type {
  AiConversationTurn,
  AiSuggestedAction,
  AiToolDeclaration,
  AiToolExecutionResult,
} from './ai-assistant.types';
import {
  type DomainToolDeps,
  runApplicationReviewDetailsTool,
  runCycleDetailsAndCriteriaTool,
  runEstimateStudentScoreTool,
  runScheduleAndNotificationsTool,
} from './ai-domain-tools.helper';
import {
  buildPersonalReminderProposal,
  resolveCurrentPageEntityContext,
} from './ai-entity-context.helper';
import { filterPermittedGuides, matchGuidesByTopic } from './ai-knowledge.data';
import { AiKnowledgeBaseService } from './ai-knowledge-base.service';
import { resolveUserRoleNamesFromDb, runSystemRolesLookup } from './ai-role-tools.helper';
import { computeUserScopeSummary, sanitizeUntrustedPayload } from './ai-security-guard';
import {
  buildAllToolDeclarations,
  selectScopedToolDeclarations,
} from './ai-tool-declarations.data';
import { resolveVisualGuideForEntry } from './ai-visual-guide-resolver';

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
    @Optional() private readonly scoringService?: ScoringService,
    @Optional() private readonly calendarService?: CalendarService,
    @Optional() private readonly tasksService?: TasksService,
    @Optional()
    @InjectModel(RoleEntity.name)
    private readonly roleModel?: Model<RoleDocument>,
  ) {}

  getDeclarations(user: AuthUser): AiToolDeclaration[] {
    return buildAllToolDeclarations(user);
  }

  getScopedDeclarations(
    user: AuthUser,
    userMessage: string,
    history: AiConversationTurn[] = [],
  ): AiToolDeclaration[] {
    return selectScopedToolDeclarations(user, userMessage, history);
  }

  async executeTool(
    user: AuthUser,
    toolName: string,
    args: Record<string, unknown> = {},
    currentPath?: string,
  ): Promise<AiToolExecutionResult> {
    const domainDeps: DomainToolDeps = {
      calendarService: this.calendarService,
      cyclesService: this.cyclesService,
      notificationsService: this.notificationsService,
      safeCall: (fn, fallback) => this.safeCall(fn, fallback),
      scoringService: this.scoringService,
      studentApplications: this.studentApplications,
      tasksService: this.tasksService,
    };

    switch (toolName) {
      case 'get_system_guide_and_rules':
        return this.runSystemGuideTool(user);
      case 'get_my_profile_and_permissions':
        return this.runProfileTool(user);
      case 'get_system_roles':
        return this.safeCall(() => runSystemRolesLookup(this.roleModel), {
          data: { roles: [], totalRoles: 0 },
          name: 'get_system_roles',
        });
      case 'get_app_navigation_guide':
        return this.runNavigationGuideTool(
          user,
          typeof args.topic === 'string' ? args.topic : undefined,
        );
      case 'search_knowledge_base':
        return this.runKnowledgeSearchTool(
          user,
          typeof args.query === 'string' ? args.query : '',
          currentPath,
        );
      case 'get_student_status':
        return this.runStudentStatusTool(user);
      case 'get_staff_workspace_overview':
        return this.runStaffOverviewTool(user);
      case 'get_cycle_details_and_criteria':
        return runCycleDetailsAndCriteriaTool(
          domainDeps,
          user,
          typeof args.cycleQuery === 'string' ? args.cycleQuery : undefined,
          typeof args.contextQuery === 'string' ? args.contextQuery : undefined,
        );
      case 'estimate_student_score':
        return runEstimateStudentScoreTool(domainDeps, user, {
          cycleQuery: typeof args.cycleQuery === 'string' ? args.cycleQuery : undefined,
          entries: args.entries,
        });
      case 'get_application_review_details':
        return runApplicationReviewDetailsTool(
          domainDeps,
          user,
          typeof args.cycleQuery === 'string' ? args.cycleQuery : undefined,
        );
      case 'get_my_schedule_and_notifications':
        return runScheduleAndNotificationsTool(domainDeps, user);
      case 'get_current_page_entity_context':
        return this.runCurrentPageEntityTool(user, currentPath);
      case 'propose_personal_reminder':
        return buildPersonalReminderProposal(args);
      default:
        return {
          data: { error: `Công cụ "${toolName}" không tồn tại hoặc không được phép gọi.` },
          name: toolName,
        };
    }
  }

  private async runCurrentPageEntityTool(
    user: AuthUser,
    currentPath?: string,
  ): Promise<AiToolExecutionResult> {
    const resolved = await resolveCurrentPageEntityContext(
      {
        cyclesService: this.cyclesService,
        programsService: this.programsService,
        reviewerScope: this.reviewerScope,
        safeCall: (fn, fallback) => this.safeCall(fn, fallback),
        studentApplications: this.studentApplications,
      },
      user,
      currentPath,
    );
    return (
      resolved ?? {
        data: { message: 'Trang hiện tại không trỏ tới một đợt, hồ sơ hay chương trình cụ thể.' },
        name: 'get_current_page_entity_context',
      }
    );
  }

  private async runSystemGuideTool(user: AuthUser): Promise<AiToolExecutionResult> {
    const config = await this.systemConfigService.getConfig();
    const isStudent = user.roleCodes.includes('STUDENT');
    const guideText = isStudent ? config.studentGuide : config.staffGuide;

    return {
      citations: [{ label: 'Quy định & Cẩm nang hệ thống', source: 'system_config' }],
      data: sanitizeUntrustedPayload({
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
      }),
      name: 'get_system_guide_and_rules',
    };
  }

  private async runProfileTool(user: AuthUser): Promise<AiToolExecutionResult> {
    const roleNames = await resolveUserRoleNamesFromDb(user.roleCodes, this.roleModel);
    const permittedGuides = filterPermittedGuides(user).map((guide) => ({
      href: guide.href,
      label: guide.label,
      summary: guide.summary,
    }));

    return {
      citations: [{ label: 'Hồ sơ & Phạm vi tài khoản', source: 'profile' }],
      data: sanitizeUntrustedPayload({
        facultyCodes: user.facultyCodes ?? [],
        institutionalCode: user.institutionalCode,
        majorCodes: user.majorCodes ?? [],
        name: user.name,
        permittedRoutes: permittedGuides,
        programIdsCount: user.programIds?.length ?? 0,
        roleLabel: roleNames.join(', ') || 'Người dùng',
        scopeSummary: computeUserScopeSummary(user),
      }),
      name: 'get_my_profile_and_permissions',
    };
  }

  private runNavigationGuideTool(user: AuthUser, topic?: string): AiToolExecutionResult {
    const permitted = filterPermittedGuides(user);
    const matched = matchGuidesByTopic(permitted, topic);
    const chosen = matched.length > 0 ? matched.slice(0, 4) : permitted.slice(0, 5);
    const topEntry = matched[0];
    const visualGuide = topEntry
      ? resolveVisualGuideForEntry(topEntry.topic, topEntry.audience, topEntry)
      : null;

    return {
      citations: matched.length
        ? [{ label: `Hướng dẫn: ${matched[0].label}`, source: 'navigation_guide' }]
        : [],
      data: {
        guides: chosen.map((item) => ({
          href: item.href,
          label: item.label,
          steps: item.steps,
          summary: item.summary,
          topic: item.topic,
        })),
        hasExactMatch: matched.length > 0,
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
    currentPath?: string,
  ): Promise<AiToolExecutionResult> {
    const hits = await this.knowledgeBaseService.search(user, query, 3, currentPath);
    return {
      citations: hits.slice(0, 2).map((h) => ({
        label: h.heading.slice(0, 60),
        source: h.source,
      })),
      data: { hits, totalHits: hits.length },
      name: 'search_knowledge_base',
    };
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
      citations: [{ label: 'Dữ liệu hồ sơ & tài khoản của bạn', source: 'student_status' }],
      data: sanitizeUntrustedPayload({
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
      }),
      name: 'get_student_status',
      suggestedActions: actions.slice(0, 3),
    };
  }

  private summarizeStudentApplication(app: StudentApplicationResponse) {
    const supplementItems: Array<{ comment: string | null; criterionCode: string }> = [];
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

    const programs = extractCollectionItems(
      programsRaw as StaffProgramItem[] | { items: StaffProgramItem[] },
    );
    const cycles = extractCollectionItems(
      cyclesRaw as StaffCycleItem[] | { items: StaffCycleItem[] },
    );
    const programNameById = new Map(
      programs.filter((p) => Boolean(p.id && p.name)).map((p) => [String(p.id), String(p.name)]),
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
      citations: [{ label: 'Thống kê phạm vi phụ trách', source: 'staff_overview' }],
      data: sanitizeUntrustedPayload({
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
      }),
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
