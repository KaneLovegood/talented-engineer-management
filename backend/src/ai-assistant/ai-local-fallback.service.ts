import { Injectable } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { AiAgentToolsService } from './ai-agent-tools.service';
import type { AiAgentRunResult, AiSuggestedAction } from './ai-assistant.types';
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
  ): Promise<AiAgentRunResult> {
    const isStudent = user.roleCodes.includes('STUDENT');
    const normalized = normalizeVietnameseText(question);
    const toolsUsed: string[] = [];
    const suggestedActions: AiSuggestedAction[] = [];

    const navResult = await this.toolsService.executeTool(user, 'get_app_navigation_guide', {
      topic: question,
    });
    const navData = navResult.data as {
      guides?: Array<{ href: string; label: string; steps: string[]; summary: string }>;
      hasExactMatch?: boolean;
    };

    if (isGreetingOrIdentityQuery(question)) {
      this.appendActions(suggestedActions, navResult.suggestedActions);
      const botName =
        assistantName?.trim() || 'Trợ lý ảo của hệ thống Quản lý Kỹ sư Tài năng (KSTN)';
      return {
        content: [
          `Chào **${user.name}**, mình là **${botName}**.`,
          isStudent
            ? 'Mình có thể hỗ trợ bạn:\n- Xem các đợt xét tuyển đang mở và kiểm tra trạng thái hồ sơ của bạn\n- Hướng dẫn từng bước nộp hồ sơ, bổ sung minh chứng, khai báo kho thành tích\n- Kiểm tra lớp KSTN và cách liên hệ giảng viên điều phối'
            : 'Mình có thể hỗ trợ thầy/cô:\n- Xem nhanh thống kê đợt xét duyệt và số lượng hồ sơ chờ xử lý\n- Hướng dẫn từng bước tạo đợt, thiết lập bộ tiêu chí, chấm điểm và yêu cầu sinh viên bổ sung\n- Hướng dẫn trình duyệt danh sách trúng tuyển, xếp lớp và công bố lớp KSTN',
          'Bạn cứ hỏi trực tiếp việc bạn cần thao tác, mình sẽ hướng dẫn cụ thể và chỉ đường ngay trên màn hình nhé.',
        ].join('\n\n'),
        model: 'kstn-grounded-agent',
        provider: 'local-fallback',
        suggestedActions: suggestedActions.slice(0, 3),
        toolsUsed: [],
        visualGuide: null,
      };
    }

    const lines: string[] = [];
    const wantsStatus = this.wantsLiveStatus(normalized);
    const wantsRules = this.wantsRulesOrContact(normalized);

    if (wantsStatus) {
      const statusToolName = isStudent ? 'get_student_status' : 'get_staff_workspace_overview';
      const statusResult = await this.toolsService.executeTool(user, statusToolName);
      toolsUsed.push(statusToolName);
      this.appendActions(suggestedActions, statusResult.suggestedActions);

      lines.push(
        isStudent
          ? this.formatStudentStatusSection(statusResult.data as Record<string, unknown>)
          : this.formatStaffStatusSection(statusResult.data as Record<string, unknown>),
      );
    }

    if (wantsRules) {
      const rulesResult = await this.toolsService.executeTool(user, 'get_system_guide_and_rules');
      toolsUsed.push('get_system_guide_and_rules');
      lines.push(this.formatSystemRulesSection(rulesResult.data as Record<string, unknown>));
    }

    const guides = navData.guides ?? [];
    if (navData.hasExactMatch && guides.length > 0) {
      toolsUsed.push('get_app_navigation_guide');
      this.appendActions(suggestedActions, navResult.suggestedActions);
      lines.push(this.formatGuidesSection(guides));
    }

    const kbResult = await this.toolsService.executeTool(user, 'search_knowledge_base', {
      query: question,
    });
    const kbHits =
      (kbResult.data as { hits?: Array<{ excerpt: string; heading: string }> }).hits ?? [];
    if (kbHits.length > 0) {
      toolsUsed.push('search_knowledge_base');
      lines.push(this.formatKnowledgeSection(kbHits));
    }

    if (lines.length === 0) {
      this.appendActions(suggestedActions, navResult.suggestedActions);
      lines.push(
        isStudent
          ? 'Mình là **Trợ lý ảo của hệ thống KSTN**. Bạn có thể hỏi mình về đợt xét tuyển đang mở, cách nộp hồ sơ, bổ sung minh chứng, kho thành tích cá nhân, lớp KSTN hoặc cách liên hệ giảng viên điều phối.'
          : 'Mình là **Trợ lý ảo của hệ thống KSTN**. Thầy/cô có thể hỏi về thống kê hồ sơ cần duyệt, cách mở đợt xét duyệt, tạo bộ tiêu chí, thẩm định minh chứng hoặc xếp lớp KSTN.',
      );
    }

    return {
      content: lines.join('\n\n'),
      model: 'kstn-grounded-agent',
      provider: 'local-fallback',
      suggestedActions: suggestedActions.slice(0, 3),
      toolsUsed,
      visualGuide: navData.hasExactMatch ? (navResult.visualGuide ?? null) : null,
    };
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
        (app.itemsNeedingAttention as Array<{ criterionCode: string; comment: string | null }>) ??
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
      (data.applicationStats as { total?: number; byStatus?: Record<string, number> }) ?? {};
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
