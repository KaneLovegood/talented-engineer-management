import { formatPageEntitySnapshot } from './ai-entity-context.helper';

function formatDateCompact(raw: unknown): string {
  if (!raw) {
    return 'chưa rõ';
  }
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) {
    return String(raw);
  }
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

const SNAPSHOT_STATUS_LABELS: Record<string, string> = {
  APPROVED: 'Đã duyệt / Trúng tuyển',
  CLASS_ASSIGNED: 'Đã xếp lớp',
  COMPLETED: 'Đã hoàn thành',
  CONTINUED: 'Đủ điều kiện chuyển tiếp',
  DRAFT: 'Bản nháp',
  ENDED: 'Đã kết thúc',
  IN_PROGRESS: 'Đang diễn ra',
  NEEDS_SUPPLEMENT: 'Yêu cầu bổ sung minh chứng',
  PENDING: 'Đang chờ xét duyệt',
  REJECTED: 'Không đạt / Từ chối',
};

function labelStatusVi(raw: unknown): string {
  const key = String(raw ?? '').trim();
  return SNAPSHOT_STATUS_LABELS[key] ?? (key || 'chưa rõ');
}

export function buildCompactSnapshotText(params: {
  cycleData?: Record<string, unknown>;
  detailLevel?: 'compact' | 'rich';
  guides: Array<{ label: string; steps: string[] }>;
  hasExactGuideMatch: boolean;
  kbHits: Array<{ excerpt: string; heading: string }>;
  pageEntityData?: Record<string, unknown>;
  reviewData?: Record<string, unknown>;
  rules: {
    allowedEvidenceExtensions?: string;
    contactEmail?: string;
    contactPhone?: string;
    maxEvidenceFileSizeMb?: number;
  };
  scheduleData?: Record<string, unknown>;
  statusData?: unknown;
}): string {
  const isRich = params.detailLevel === 'rich';
  const lines: string[] = [];

  const entityText = formatPageEntitySnapshot(params.pageEntityData);
  if (entityText) {
    lines.push(entityText);
  }

  if (params.hasExactGuideMatch && params.guides.length > 0) {
    lines.push('Hướng dẫn thao tác chính xác trên hệ thống:');
    for (const guide of params.guides.slice(0, isRich ? 3 : 2)) {
      lines.push(`- ${guide.label}: ${guide.steps.slice(0, isRich ? 6 : 3).join(' ')}`);
    }
  }

  if (params.kbHits.length > 0) {
    lines.push('Tài liệu nghiệp vụ KSTN đã truy xuất:');
    const maxHits = isRich ? 4 : 2;
    const maxExcerpt = isRich ? 1050 : 520;
    for (const hit of params.kbHits.slice(0, maxHits)) {
      const shortText =
        hit.excerpt.length > maxExcerpt ? `${hit.excerpt.slice(0, maxExcerpt)}...` : hit.excerpt;
      lines.push(`### ${hit.heading}\n${shortText}`);
    }
  }

  if (params.statusData) {
    const statusObj = params.statusData as Record<string, unknown>;
    const appStats = statusObj.applicationStats as
      { byStatus?: Record<string, number>; total?: number } | undefined;
    const cyclesSummary = statusObj.cyclesSummary as
      | {
          inProgressCount?: number;
          recentCycles?: Array<{ name?: string; reviewEndAt?: string | null; status?: string }>;
          total?: number;
        }
      | undefined;
    const openCycles = statusObj.openCycles as
      Array<{ applicationEndAt?: string; intakePaused?: boolean; name?: string }> | undefined;
    const applications = statusObj.applications as
      | Array<{
          cycleName?: string;
          itemsNeedingAttention?: Array<{ comment?: string | null; criterionCode: string }>;
          status?: string;
          totalScore?: number;
        }>
      | undefined;
    const warehouse = statusObj.achievementWarehouse as
      { approvedCount?: number; maxQuota?: number; totalInWarehouse?: number } | undefined;
    const myClass = statusObj.myClass as { className?: string; programName?: string } | null;

    if (appStats || cyclesSummary) {
      const byStatus = appStats?.byStatus ?? {};
      lines.push(
        `Thống kê phạm vi: ${String(cyclesSummary?.total ?? 0)} đợt (${String(cyclesSummary?.inProgressCount ?? 0)} đang diễn ra), ${String(appStats?.total ?? 0)} hồ sơ (Chờ duyệt: ${String(byStatus.PENDING ?? 0)}, Cần bổ sung: ${String(byStatus.NEEDS_SUPPLEMENT ?? 0)}, Đã duyệt: ${String(byStatus.APPROVED ?? 0)}, Từ chối: ${String(byStatus.REJECTED ?? 0)}).`,
      );
      for (const cyc of (cyclesSummary?.recentCycles ?? []).slice(0, isRich ? 5 : 3)) {
        lines.push(
          `  - Đợt ${String(cyc.name ?? '')} (${labelStatusVi(cyc.status)}, hạn duyệt ${formatDateCompact(cyc.reviewEndAt)})`,
        );
      }
    } else if (openCycles || applications) {
      lines.push(
        `Sinh viên: ${String(openCycles?.length ?? 0)} đợt đang mở, ${String(applications?.length ?? 0)} hồ sơ, kho thành tích ${String(warehouse?.totalInWarehouse ?? 0)}/${String(warehouse?.maxQuota ?? 20)}.`,
      );
      for (const cyc of (openCycles ?? []).slice(0, isRich ? 5 : 3)) {
        lines.push(
          `  - Đợt mở: ${String(cyc.name ?? '')} (hạn nộp ${formatDateCompact(cyc.applicationEndAt)}${cyc.intakePaused ? ', tạm dừng nhận' : ''})`,
        );
      }
      for (const app of (applications ?? []).slice(0, isRich ? 5 : 3)) {
        lines.push(
          `  - Hồ sơ "${String(app.cycleName ?? '')}": ${labelStatusVi(app.status)}, điểm ${String(app.totalScore ?? 0)}`,
        );
        for (const item of (app.itemsNeedingAttention ?? []).slice(0, isRich ? 4 : 2)) {
          lines.push(
            `    * Tiêu chí ${item.criterionCode}: ${item.comment || 'Cần bổ sung minh chứng'}`,
          );
        }
      }
      if (myClass?.className) {
        lines.push(`  - Lớp KSTN: ${myClass.className} (${String(myClass.programName ?? '')})`);
      }
    }
  }

  if (params.cycleData) {
    const cycles = (params.cycleData.cycles as Array<Record<string, unknown>>) ?? [];
    if (cycles.length > 0) {
      lines.push('Chi tiết đợt & tiêu chí đánh giá:');
      for (const cyc of cycles.slice(0, isRich ? 3 : 2)) {
        const criteria = (cyc.criteria as Array<Record<string, unknown>>) ?? [];
        lines.push(
          `- Đợt "${String(cyc.name ?? '')}" (hạn nộp ${formatDateCompact(cyc.applicationEndAt)}, ${criteria.length} tiêu chí):`,
        );
        for (const crit of criteria.slice(0, isRich ? 8 : 4)) {
          lines.push(
            `  * ${String(crit.name ?? crit.code ?? '')}: tối đa ${String(crit.maxScore ?? 0)} điểm, trọng số ${String(crit.weight ?? 1)}${crit.isMandatory ? ' (bắt buộc)' : ''}${crit.condition ? ` — ĐK: ${String(crit.condition)}` : ''}`,
          );
        }
      }
    }
  }

  if (params.reviewData) {
    const apps = (params.reviewData.applications as Array<Record<string, unknown>>) ?? [];
    const priority =
      (params.reviewData.priorityApplications as Array<Record<string, unknown>>) ?? [];
    if (apps.length > 0) {
      lines.push('Chi tiết thẩm định hồ sơ cá nhân:');
      for (const app of apps.slice(0, isRich ? 3 : 2)) {
        lines.push(
          `- "${String(app.cycleName ?? '')}": ${labelStatusVi(app.status)}, tổng điểm ${String(app.totalScore ?? 0)}`,
        );
        const items = (app.items as Array<Record<string, unknown>>) ?? [];
        for (const it of items.slice(0, isRich ? 6 : 3)) {
          lines.push(
            `  * ${String(it.criterionCode ?? '')}: ${labelStatusVi(it.status)}${it.score !== undefined ? ` (${String(it.score)}đ)` : ''}${it.comment ? ` — Nhận xét: ${String(it.comment)}` : ''}`,
          );
        }
      }
    } else if (priority.length > 0) {
      lines.push(`Danh sách hồ sơ ưu tiên xử lý (${priority.length} hồ sơ):`);
      for (const p of priority.slice(0, isRich ? 6 : 3)) {
        lines.push(
          `- ${String(p.studentName ?? '')} (${String(p.studentCode ?? '')}) — Đợt ${String(p.cycleName ?? '')}: ${labelStatusVi(p.status)}`,
        );
      }
    }
  }

  if (params.scheduleData) {
    const events =
      (params.scheduleData.upcomingEventsNext14Days as Array<{
        startTime?: string;
        title?: string;
      }>) ?? [];
    const unreadCount = Number(params.scheduleData.unreadNotificationsCount ?? 0);
    const taskCount = Number(params.scheduleData.pendingTasksCount ?? 0);
    lines.push(
      `Lịch 14 ngày tới: ${events.length} mốc/sự kiện, ${taskCount} nhiệm vụ chưa xong, ${unreadCount} thông báo chưa đọc.`,
    );
    for (const ev of events.slice(0, isRich ? 5 : 3)) {
      lines.push(`  - ${formatDateCompact(ev.startTime)}: ${String(ev.title ?? '')}`);
    }
  }

  if (params.rules.allowedEvidenceExtensions || params.rules.maxEvidenceFileSizeMb) {
    lines.push(
      `Quy định tệp & liên hệ: định dạng ${params.rules.allowedEvidenceExtensions ?? 'pdf,png,jpg,jpeg'}, tối đa ${String(params.rules.maxEvidenceFileSizeMb ?? 10)} MB${params.rules.contactEmail ? `, email hỗ trợ ${params.rules.contactEmail}` : ''}.`,
    );
  }

  return lines.join('\n').slice(0, isRich ? 6500 : 2800);
}
