/**
 * Payload-aware error formatters for complex blocked operations.
 */

export const CYCLE_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Nháp',
  IN_PROGRESS: 'Đang diễn ra',
  ENDED: 'Đã kết thúc',
  PUBLISHED: 'Đã kết thúc',
};

export function formatCycleDeleteBlockedMessage(
  _payload?: Record<string, unknown>,
  _fallbackMessage?: string,
): string {
  return 'Đợt đã phát sinh lịch sử và không thể xóa riêng. Muốn xóa lịch sử này cần xóa chương trình chứa đợt.';
}

export function formatProgramDeleteBlockedMessage(
  payload?: Record<string, unknown>,
  fallbackMessage?: string,
): string {
  const enrollmentCount =
    typeof payload?.enrollmentCount === 'number' ? payload.enrollmentCount : 0;
  const blockingCycleStatuses = Array.isArray(payload?.blockingCycleStatuses)
    ? (payload.blockingCycleStatuses as string[])
    : [];
  const cycleTotal =
    payload?.cycleCounts &&
    typeof (payload.cycleCounts as Record<string, unknown>).total === 'number'
      ? ((payload.cycleCounts as Record<string, unknown>).total as number)
      : 0;
  const applicationCount =
    typeof payload?.applicationCount === 'number' ? payload.applicationCount : 0;
  const progressionHistoryCount =
    typeof payload?.progressionHistoryCount === 'number' ? payload.progressionHistoryCount : 0;

  const reasons: string[] = [];
  if (blockingCycleStatuses.length > 0) {
    const statusNames = blockingCycleStatuses.map((s) => CYCLE_STATUS_LABELS[s] ?? s).join(', ');
    reasons.push(`đợt xét duyệt ở trạng thái (${statusNames})`);
  } else if (cycleTotal > 0) {
    reasons.push(`${cycleTotal} đợt xét tuyển`);
  }
  if (enrollmentCount > 0) {
    reasons.push(`${enrollmentCount} sinh viên đã trúng tuyển/nhập học`);
  }
  if (applicationCount > 0) {
    reasons.push(`${applicationCount} hồ sơ`);
  }
  if (progressionHistoryCount > 0) {
    reasons.push(`${progressionHistoryCount} bản ghi tiến độ`);
  }

  if (reasons.length > 0) {
    return `Không thể xóa chương trình vì còn ${reasons.join(' và ')}.`;
  }

  return (
    fallbackMessage ||
    'Không thể xóa chương trình vì còn dữ liệu lịch sử hoặc đợt xét duyệt đang chặn.'
  );
}

export function formatScoringVersionDeleteBlockedMessage(
  payload?: Record<string, unknown>,
  fallbackMessage?: string,
): string {
  const references = Array.isArray(payload?.references) ? (payload.references as any[]) : [];
  const externalReferences = Array.isArray(payload?.externalReferences)
    ? (payload.externalReferences as any[])
    : [];
  const blockers =
    payload?.blockers && typeof payload.blockers === 'object'
      ? (payload.blockers as Record<string, unknown>)
      : undefined;

  if (!references.length && !externalReferences.length) {
    const parts: string[] = [];
    const appCount = typeof blockers?.applicationCount === 'number' ? blockers.applicationCount : 0;
    const extCount =
      typeof blockers?.externalRuleSourceReferenceCount === 'number'
        ? blockers.externalRuleSourceReferenceCount
        : 0;
    if (appCount > 0) {
      parts.push(`${appCount} hồ sơ sinh viên`);
    }
    if (extCount > 0) {
      parts.push(`${extCount} tiêu chí của bộ khác đang kế thừa quy tắc`);
    }
    if (parts.length > 0) {
      return `Không thể xóa phiên bản vì còn liên kết với ${parts.join(' và ')}.`;
    }
    return fallbackMessage || 'Phiên bản đã có dữ liệu liên kết nên không thể xóa vĩnh viễn.';
  }

  const lines: string[] = ['Không thể xóa phiên bản vì đang được sử dụng bởi:'];
  if (references.length > 0) {
    const byProgram = new Map<string, Array<{ cycleName: string; cycleStatus?: string }>>();
    for (const ref of references) {
      const programName = String(ref.programName || ref.programId || 'Chương trình');
      if (!byProgram.has(programName)) {
        byProgram.set(programName, []);
      }
      byProgram.get(programName)!.push({
        cycleName: String(ref.cycleName || ref.cycleId || 'Đợt xét tuyển'),
        cycleStatus: ref.cycleStatus
          ? (CYCLE_STATUS_LABELS[ref.cycleStatus] ?? String(ref.cycleStatus))
          : undefined,
      });
    }
    for (const [pName, cycles] of byProgram.entries()) {
      lines.push(`${pName}`);
      for (const c of cycles) {
        lines.push(`├── ${c.cycleName}${c.cycleStatus ? ` - ${c.cycleStatus}` : ''}`);
      }
    }
  }
  if (externalReferences.length > 0) {
    const names = [...new Set(externalReferences.map((r) => String(r.ruleSetName || r.ruleSetId)))];
    lines.push(`Kế thừa quy tắc: ${names.join(', ')}`);
  }
  return lines.join('\n');
}

export function formatClassCapacityExceededMessage(
  payload?: Record<string, unknown>,
  fallbackMessage?: string,
): string {
  if (payload?.availableSeats !== undefined && payload?.requiredSeats !== undefined) {
    return `Tổng chỗ còn lại trong các lớp (${payload.availableSeats}) không đủ cho ${payload.requiredSeats} sinh viên trúng tuyển.`;
  }
  return fallbackMessage || 'Sĩ số các lớp vượt quá giới hạn hoặc không đủ chỗ cho sinh viên.';
}
