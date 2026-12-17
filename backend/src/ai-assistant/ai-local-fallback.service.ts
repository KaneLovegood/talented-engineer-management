import { Injectable } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { AiAgentToolsService } from './ai-agent-tools.service';
import type { AiAgentRunResult, AiCitation, AiSuggestedAction } from './ai-assistant.types';
import {
  buildFollowUpPrompts,
  isScheduleOrNotificationQuery,
  mergeCitations,
} from './ai-assistant-prompt.helper';
import { isGreetingOrIdentityQuery, normalizeVietnameseText } from './ai-knowledge.data';

function formatDateVi(isoOrDate: unknown): string {
  if (!isoOrDate) {
    return 'chưa xác định';
  }
  const date = new Date(String(isoOrDate));
  if (Number.isNaN(date.getTime())) {
    return String(isoOrDate);
  }
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

const APPLICATION_STATUS_LABELS: Record<string, string> = {
  APPROVED: 'Đã trúng tuyển / Đạt duyệt',
  CLASS_ASSIGNED: 'Đã xếp lớp',
  COMPLETED: 'Đã hoàn thành',
  CONTINUED: 'Đủ điều kiện chuyển tiếp',
  DRAFT: 'Bản nháp (chưa nộp)',
  NEEDS_SUPPLEMENT: 'Yêu cầu bổ sung minh chứng',
  PENDING: 'Đang chờ xét duyệt',
  REJECTED: 'Không đạt / Từ chối',
};

const CYCLE_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Bản nháp',
  ENDED: 'Đã kết thúc',
  IN_PROGRESS: 'Đang diễn ra',
};

@Injectable()
export class AiLocalFallbackService {
  constructor(private readonly toolsService: AiAgentToolsService) {}

  async answer(
    user: AuthUser,
    question: string,
    assistantName?: string,
    currentPath?: string,
  ): Promise<AiAgentRunResult> {
    const isStudent = user.roleCodes.includes('STUDENT');
    const normalized = normalizeVietnameseText(question);
    const toolsUsed: string[] = [];
    const suggestedActions: AiSuggestedAction[] = [];
    const citations: AiCitation[] = [];

    const navResult = await this.toolsService.executeTool(
      user,
      'get_app_navigation_guide',
      { topic: question },
      currentPath,
    );
    const navData = navResult.data as {
      guides?: Array<{ href: string; label: string; steps: string[]; summary: string }>;
      hasExactMatch?: boolean;
    };

    if (isGreetingOrIdentityQuery(question)) {
      this.appendActions(suggestedActions, navResult.suggestedActions);
      const botName =
        assistantName?.trim() || 'Trợ lý ảo của hệ thống Quản lý Kỹ sư Tài năng (KSTN)';
      return {
        citations: [],
        content: [
          `Chào **${user.name}**, mình là **${botName}** thuộc **Hệ thống Quản lý & Xét tuyển Chương trình Đào tạo Kỹ sư Tài năng (KSTN) — Khoa Công nghệ Thông tin, Trường Đại học Công nghiệp TP.HCM (IUH)**.`,
          isStudent
            ? 'Mình hỗ trợ bạn tra cứu và thao tác trên hệ thống KSTN IUH:\n- Xem các đợt xét tuyển đang mở, tiêu chí đánh giá và ước tính điểm tham khảo\n- Kiểm tra trạng thái hồ sơ, tiêu chí cần bổ sung và nhận xét giảng viên\n- Theo dõi lịch hạn nộp, nhiệm vụ, thông báo, kho thành tích và lớp KSTN'
            : 'Mình hỗ trợ thầy/cô tra cứu và điều phối trên hệ thống KSTN IUH:\n- Xem nhanh thống kê đợt xét duyệt và danh sách hồ sơ ưu tiên chờ xử lý\n- Hướng dẫn từng bước tạo đợt, thiết lập bộ tiêu chí, chấm điểm và yêu cầu sinh viên bổ sung\n- Theo dõi lịch xét duyệt, thông báo, trình phê duyệt và xếp lớp KSTN',
          'Bạn cứ đặt câu hỏi bằng tiếng Việt về việc cần thực hiện, mình sẽ hướng dẫn chi tiết và chỉ đường ngay trên màn hình nhé.',
        ].join('\n\n'),
        followUpPrompts: buildFollowUpPrompts({ isStudent, toolsUsed: [], userMessage: question }),
        model: 'kstn-grounded-agent',
        provider: 'local-fallback',
        suggestedActions: suggestedActions.slice(0, 3),
        toolsUsed: [],
        visualGuide: null,
      };
    }

    const lines: string[] = [];
    const wantsRoles = this.wantsSystemRoles(normalized);
    const wantsStatus = this.wantsLiveStatus(normalized);
    const wantsRules = this.wantsRulesOrContact(normalized);
    const wantsSchedule = isScheduleOrNotificationQuery(question);

    if (wantsRoles) {
      const rolesResult = await this.toolsService.executeTool(
        user,
        'get_system_roles',
        {},
        currentPath,
      );
      toolsUsed.push('get_system_roles');
      this.appendActions(suggestedActions, rolesResult.suggestedActions);
      mergeCitations(citations, rolesResult.citations);
      lines.push(this.formatSystemRolesSection(rolesResult.data as Record<string, unknown>));
    }

    if (wantsSchedule) {
      const schedResult = await this.toolsService.executeTool(
        user,
        'get_my_schedule_and_notifications',
        {},
        currentPath,
      );
      toolsUsed.push('get_my_schedule_and_notifications');
      this.appendActions(suggestedActions, schedResult.suggestedActions);
      mergeCitations(citations, schedResult.citations);
      lines.push(this.formatScheduleSection(schedResult.data as Record<string, unknown>));
    }

    if (wantsStatus) {
      const statusToolName = isStudent ? 'get_student_status' : 'get_staff_workspace_overview';
      const statusResult = await this.toolsService.executeTool(
        user,
        statusToolName,
        {},
        currentPath,
      );
      toolsUsed.push(statusToolName);
      this.appendActions(suggestedActions, statusResult.suggestedActions);
      mergeCitations(citations, statusResult.citations);

      lines.push(
        isStudent
          ? this.formatStudentStatusSection(statusResult.data as Record<string, unknown>)
          : this.formatStaffStatusSection(statusResult.data as Record<string, unknown>),
      );
    }

    if (wantsRules) {
      const rulesResult = await this.toolsService.executeTool(
        user,
        'get_system_guide_and_rules',
        {},
        currentPath,
      );
      toolsUsed.push('get_system_guide_and_rules');
      mergeCitations(citations, rulesResult.citations);
      lines.push(this.formatSystemRulesSection(rulesResult.data as Record<string, unknown>));
    }

    const guides = navData.guides ?? [];
    if (navData.hasExactMatch && guides.length > 0) {
      toolsUsed.push('get_app_navigation_guide');
      this.appendActions(suggestedActions, navResult.suggestedActions);
      mergeCitations(citations, navResult.citations);
      lines.push(this.formatGuidesSection(guides));
    }

    const kbResult = await this.toolsService.executeTool(
      user,
      'search_knowledge_base',
      { query: question },
      currentPath,
    );
    const kbHits =
      (kbResult.data as { hits?: Array<{ excerpt: string; heading: string }> }).hits ?? [];
    if (kbHits.length > 0) {
      toolsUsed.push('search_knowledge_base');
      mergeCitations(citations, kbResult.citations);
      lines.push(this.formatKnowledgeSection(kbHits));
    }

    if (lines.length === 0) {
      this.appendActions(suggestedActions, navResult.suggestedActions);
      lines.push(
        isStudent
          ? 'Mình là **Trợ lý ảo của hệ thống KSTN**. Bạn có thể hỏi mình về đợt xét tuyển đang mở, tiêu chí & ước tính điểm, cách nộp hồ sơ, bổ sung minh chứng, lịch hạn nộp, kho thành tích cá nhân hoặc lớp KSTN.'
          : 'Mình là **Trợ lý ảo của hệ thống KSTN**. Thầy/cô có thể hỏi về thống kê hồ sơ cần duyệt, danh sách hồ sơ ưu tiên, cách mở đợt xét duyệt, tạo bộ tiêu chí, thẩm định minh chứng hoặc xếp lớp KSTN.',
      );
    }

    return {
      citations: citations.slice(0, 4),
      content: lines.join('\n\n'),
      followUpPrompts: buildFollowUpPrompts({ isStudent, toolsUsed, userMessage: question }),
      model: 'kstn-grounded-agent',
      provider: 'local-fallback',
      suggestedActions: suggestedActions.slice(0, 3),
      toolsUsed,
      visualGuide: navData.hasExactMatch ? (navResult.visualGuide ?? null) : null,
    };
  }

  private wantsSystemRoles(normalized: string): boolean {
    return /\b(?:role|roles)\b|vai tro|tac nhan|phan quyen/.test(normalized);
  }

  private formatSystemRolesSection(data: Record<string, unknown>): string {
    const roles = (data.roles as Array<Record<string, unknown>>) ?? [];
    const total = Number(data.totalRoles ?? roles.length);
    if (roles.length === 0) {
      return 'Hiện chưa có vai trò nào đang hoạt động trong cơ sở dữ liệu.';
    }
    const parts: string[] = [`### Hệ thống hiện có **${total} vai trò** trong cơ sở dữ liệu`];
    for (const r of roles) {
      const name = String(r.name ?? '');
      const scope = r.scopeLabel ? ` *(${String(r.scopeLabel)})*` : '';
      const desc = r.description ? `: ${String(r.description)}` : '';
      parts.push(`- **${name}**${scope}${desc}`);
    }
    return parts.join('\n');
  }

  private wantsLiveStatus(normalized: string): boolean {
    return [
      'trang thai',
      'kiem tra',
      'tom tat',
      'tien do',
      'ho so cua toi',
      'dot',
      'lop',
      'bao nhieu',
      'thong ke',
      'can duyet',
      'cho duyet',
      'bo sung',
      'thanh tich',
      'dieu phoi',
      'lien he',
    ].some((kw) => normalized.includes(kw));
  }

  private wantsRulesOrContact(normalized: string): boolean {
    return [
      'quy dinh',
      'file',
      'tep',
      'dung luong',
      'mb',
      'pdf',
      'email',
      'sdt',
      'lien he',
      'dia chi',
      'zalo',
      'cam nang',
    ].some((kw) => normalized.includes(kw));
  }

  private formatScheduleSection(data: Record<string, unknown>): string {
    const events = (data.upcomingEventsNext14Days as Array<Record<string, unknown>>) ?? [];
    const tasks = (data.pendingTasks as Array<Record<string, unknown>>) ?? [];
    const unread = (data.unreadNotifications as Array<Record<string, unknown>>) ?? [];
    const parts: string[] = ['### Lịch sắp tới, Nhiệm vụ & Thông báo'];
    parts.push(`- **Sự kiện / mốc đợt trong 14 ngày tới:** ${events.length} mục`);
    for (const ev of events.slice(0, 4)) {
      parts.push(`  - **${String(ev.title)}** — ${formatDateVi(ev.startTime)}`);
    }
    parts.push(
      `- **Nhiệm vụ chưa hoàn thành:** ${String(data.pendingTasksCount ?? tasks.length)} mục`,
    );
    for (const t of tasks.slice(0, 3)) {
      parts.push(
        `  - ${String(t.title)}${t.dueDate ? ` *(hạn: ${formatDateVi(t.dueDate)})*` : ''}`,
      );
    }
    parts.push(
      `- **Thông báo chưa đọc:** ${String(data.unreadNotificationsCount ?? unread.length)} thông báo`,
    );
    for (const n of unread.slice(0, 3)) {
      parts.push(`  - **${String(n.title)}**: ${String(n.message ?? '')}`);
    }
    return parts.join('\n');
  }

  private formatStudentStatusSection(data: Record<string, unknown>): string {
    const openCycles = (data.openCycles as Array<Record<string, unknown>>) ?? [];
    const applications = (data.applications as Array<Record<string, unknown>>) ?? [];
    const warehouse = (data.achievementWarehouse as Record<string, unknown>) ?? {};
    const myClass = data.myClass as Record<string, unknown> | null;
    const coordinators = (data.assignedCoordinators as Array<Record<string, unknown>>) ?? [];

    const parts: string[] = ['### Tổng quan tài khoản Sinh viên của bạn'];
    parts.push(`- **Đợt xét tuyển đang mở phù hợp:** ${openCycles.length} đợt`);
    for (const cycle of openCycles.slice(0, 3)) {
      parts.push(
        `  - **${String(cycle.name)}** (${String(cycle.programName ?? 'KSTN')}) — Hạn nộp: ${formatDateVi(cycle.applicationEndAt)}${cycle.intakePaused ? ' *(Đang tạm dừng nhận hồ sơ)*' : ''}`,
      );
    }

    parts.push(`- **Hồ sơ xét tuyển:** ${applications.length} hồ sơ`);
    for (const app of applications.slice(0, 3)) {
      const statusCode = String(app.status ?? 'DRAFT');
      const statusText = APPLICATION_STATUS_LABELS[statusCode] ?? statusCode;
      parts.push(
        `  - **${String(app.cycleName ?? 'Đợt xét tuyển')}**: ${statusText} (Điểm: ${String(app.totalScore ?? 0)})`,
      );
      const attention =
        (app.itemsNeedingAttention as Array<{ comment: string | null; criterionCode: string }>) ??
        [];
      for (const item of attention.slice(0, 3)) {
        parts.push(
          `    - Tiêu chí **${item.criterionCode}**: ${item.comment || 'Cần kiểm tra và cập nhật minh chứng'}`,
        );
      }
    }

    parts.push(
      `- **Kho thành tích cá nhân:** ${String(warehouse.totalInWarehouse ?? 0)}/${String(warehouse.maxQuota ?? 20)} mục (${String(warehouse.approvedCount ?? 0)} đã duyệt, ${String(warehouse.pendingCount ?? 0)} chờ duyệt).`,
    );

    if (myClass) {
      parts.push(
        `- **Lớp KSTN của bạn:** ${String(myClass.className ?? '')} (${String(myClass.programName ?? '')}).`,
      );
    }
    if (coordinators.length > 0) {
      const coordList = coordinators
        .map((c) => `${String(c.name)} (${String(c.email)})`)
        .join(', ');
      parts.push(`- **Giảng viên điều phối phụ trách:** ${coordList}`);
    }

    return parts.join('\n');
  }

  private formatStaffStatusSection(data: Record<string, unknown>): string {
    const programs = (data.programsSummary as Record<string, unknown>) ?? {};
    const cycles = (data.cyclesSummary as Record<string, unknown>) ?? {};
    const appStats =
      (data.applicationStats as { byStatus?: Record<string, number>; total?: number }) ?? {};
    const byStatus = appStats.byStatus ?? {};

    const parts: string[] = ['### Tổng quan công việc Giảng viên / Cán bộ'];
    parts.push(
      `- **Chương trình trong phạm vi:** ${String(programs.total ?? 0)} chương trình (${String(programs.activeCount ?? 0)} đang hoạt động).`,
    );
    parts.push(
      `- **Đợt xét duyệt:** ${String(cycles.total ?? 0)} đợt (${String(cycles.inProgressCount ?? 0)} đang diễn ra, ${String(cycles.draftCount ?? 0)} bản nháp, ${String(cycles.endedCount ?? 0)} đã kết thúc).`,
    );
    parts.push(
      `- **Thống kê hồ sơ:** Tổng **${String(appStats.total ?? 0)}** hồ sơ — Chờ duyệt: **${String(byStatus.PENDING ?? 0)}**, Yêu cầu bổ sung: **${String(byStatus.NEEDS_SUPPLEMENT ?? 0)}**, Đã duyệt: **${String(byStatus.APPROVED ?? 0)}**, Từ chối: **${String(byStatus.REJECTED ?? 0)}**.`,
    );

    const recentCycles = (cycles.recentCycles as Array<Record<string, unknown>>) ?? [];
    for (const cycle of recentCycles.slice(0, 3)) {
      const rawStatus = String(cycle.status ?? '');
      const statusText = CYCLE_STATUS_LABELS[rawStatus] ?? rawStatus;
      parts.push(
        `  - **${String(cycle.name)}** (${statusText}) — Hạn xét duyệt: ${formatDateVi(cycle.reviewEndAt)}`,
      );
    }

    return parts.join('\n');
  }

  private formatSystemRulesSection(data: Record<string, unknown>): string {
    return [
      '### Quy định tệp minh chứng & Liên hệ hỗ trợ',
      `- **Định dạng minh chứng cho phép:** \`${String(data.allowedEvidenceExtensions ?? 'pdf,png,jpg,jpeg')}\` (tối đa **${String(data.maxEvidenceFileSizeMb ?? 10)} MB/tệp**).`,
      `- **Đơn vị phụ trách:** ${String(data.facultyName ?? 'Khoa CNTT')} — ${String(data.institutionName ?? 'IUH')}`,
      `- **Email:** ${String(data.contactEmail ?? '')} | **SĐT:** ${String(data.contactPhone ?? '')}`,
    ].join('\n');
  }

  private formatGuidesSection(
    guides: Array<{ href: string; label: string; steps: string[]; summary: string }>,
  ): string {
    const parts: string[] = ['### Hướng dẫn thao tác trong hệ thống'];
    for (const guide of guides.slice(0, 2)) {
      parts.push(`**${guide.label}** — ${guide.summary}`);
      for (const step of guide.steps) {
        parts.push(`- ${step}`);
      }
    }
    return parts.join('\n');
  }

  private formatKnowledgeSection(hits: Array<{ excerpt: string; heading: string }>): string {
    const parts: string[] = ['### Tài liệu hướng dẫn liên quan'];
    for (const hit of hits.slice(0, 2)) {
      parts.push(`**${hit.heading}**\n${hit.excerpt}`);
    }
    return parts.join('\n\n');
  }

  private appendActions(target: AiSuggestedAction[], incoming?: AiSuggestedAction[]): void {
    if (!incoming?.length) {
      return;
    }
    for (const item of incoming) {
      if (!target.some((existing) => existing.href === item.href)) {
        target.push(item);
      }
    }
  }
}
