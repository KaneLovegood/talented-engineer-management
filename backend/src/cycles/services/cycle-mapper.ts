import { DEFAULT_KSTN_TEMPLATE_CONFIG } from '../default-application-template';

/** Map cycle document sang DTO trả về, tách từ program-cycles.service.ts (không đổi logic). */
export function mapCycle(cycle: Record<string, any>) {
  return {
    academicYear: cycle.academicYear,
    allowPaperSubmission: cycle.allowPaperSubmission,
    applicationEndAt: new Date(cycle.applicationEndAt).toISOString(),
    applicationFormTemplate:
      cycle.applicationFormTemplate &&
      Array.isArray(cycle.applicationFormTemplate.blocks) &&
      cycle.applicationFormTemplate.blocks.length > 0
        ? cycle.applicationFormTemplate
        : DEFAULT_KSTN_TEMPLATE_CONFIG,
    applicationStartAt: new Date(cycle.applicationStartAt).toISOString(),
    closedAt: cycle.closedAt ? new Date(cycle.closedAt).toISOString() : null,
    description: cycle.description ?? null,
    eligibleUniversityYear: cycle.eligibleUniversityYear ?? null,
    id: cycle._id.toString(),
    minimumRequiredScore: cycle.minimumRequiredScore?.toString() ?? null,
    name: cycle.name,
    programId: cycle.programId,
    quota: cycle.quota,
    reviewEndAt: new Date(cycle.reviewEndAt).toISOString(),
    reviewStartAt: new Date(cycle.reviewStartAt).toISOString(),
    roundNumber: cycle.roundNumber,
    scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
    scoringRuleSetVersionHistory: cycle.scoringRuleSetVersionHistory ?? [],
    status:
      cycle.status !== 'ENDED' && new Date(cycle.applicationEndAt).getTime() <= Date.now()
        ? 'ENDED'
        : cycle.status,
    intakePaused: cycle.intakePaused ?? false,
    endedAt: cycle.endedAt
      ? new Date(cycle.endedAt).toISOString()
      : cycle.status !== 'ENDED' && new Date(cycle.applicationEndAt).getTime() <= Date.now()
        ? new Date(cycle.applicationEndAt).toISOString()
        : null,
    endReason:
      cycle.endReason ??
      (cycle.status !== 'ENDED' && new Date(cycle.applicationEndAt).getTime() <= Date.now()
        ? 'DEADLINE'
        : null),
    type: cycle.type,
    proposal: cycle.proposal ?? { status: 'DRAFT', proposedCandidateIds: [] },
    publishedAt: cycle.publishedAt ? new Date(cycle.publishedAt).toISOString() : null,
    deletedAt: cycle.deletedAt ? new Date(cycle.deletedAt).toISOString() : null,
  };
}

/**
 * Keeps one row per student so a rejected attempt plus its re-application is not
 * reported as two applicants in a cycle overview.
 */
export function currentAttemptsOf<T extends { attemptNumber?: number | null; studentId: string }>(
  applications: T[],
): T[] {
  const latestByStudent = new Map<string, number>();
  for (const application of applications) {
    latestByStudent.set(
      application.studentId,
      Math.max(latestByStudent.get(application.studentId) ?? 0, application.attemptNumber ?? 1),
    );
  }
  return applications.filter(
    (application) =>
      (application.attemptNumber ?? 1) === latestByStudent.get(application.studentId),
  );
}
