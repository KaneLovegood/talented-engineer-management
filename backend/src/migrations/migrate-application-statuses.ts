import 'dotenv/config';

import { MongoClient } from 'mongodb';
import { v7 as uuidv7 } from 'uuid';

/**
 * Thống nhất trạng thái hồ sơ về 8 trạng thái:
 * DRAFT, PENDING, NEEDS_SUPPLEMENT, APPROVED, REJECTED,
 * CLASS_ASSIGNED, CONTINUED, COMPLETED.
 *
 * - AWAITING_SUBMISSION -> DRAFT.
 * - SUBMITTED, UNDER_REVIEW, RESUBMITTED, SCORED -> PENDING.
 * - APPROVED chỉ chuyển sang trạng thái xác nhận khi có bằng chứng từ đúng
 *   enrollment/progression nguồn; nếu chưa xác nhận thì giữ nguyên.
 * - Backfill liên kết hồ sơ-enrollment khi không mơ hồ.
 * - Không tạo lịch sử chuyển trạng thái giả; ghi một bản BASELINE làm mốc
 *   khởi đầu đã biết (không thuộc chuỗi hoàn tác).
 *
 * Mặc định chỉ kiểm tra trước (dry-run). Truyền --apply để ghi dữ liệu.
 * Chạy lại an toàn: chỉ chạm bản ghi còn trạng thái cũ, chỉ ghi BASELINE khi
 * hồ sơ chưa có lịch sử. Trước khi ghi, script sao lưu các document bị ảnh
 * hưởng vào collection backup có hậu tố thời gian.
 */
const APPLY = process.argv.includes('--apply');

const SIMPLE_STATUS_MAP: Record<string, string> = {
  AWAITING_SUBMISSION: 'DRAFT',
  SUBMITTED: 'PENDING',
  UNDER_REVIEW: 'PENDING',
  RESUBMITTED: 'PENDING',
  SCORED: 'PENDING',
};

const CONFIRMATION_STATUSES = ['CLASS_ASSIGNED', 'CONTINUED', 'COMPLETED'];

interface MigrationIssue {
  applicationId: string;
  kind: string;
  detail: string;
}

async function migrate() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required for the application status migration.');
  }
  const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 10_000 });
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DATABASE || undefined);
    const applications = db.collection<any>('applications');
    const enrollments = db.collection<any>('program_enrollments');
    const progressions = db.collection<any>('enrollment_progression_history');
    const cycles = db.collection<any>('program_cycles');
    const transitions = db.collection<any>('application_status_transitions');

    const allApps = await applications.find({}).toArray();
    const cycleDocs = await cycles
      .find({ _id: { $in: [...new Set(allApps.map((a) => a.evaluationCycleId))] } })
      .toArray();
    const cycleById = new Map(cycleDocs.map((c) => [String(c._id), c]));

    const byStatus = new Map<string, number>();
    for (const app of allApps) {
      byStatus.set(String(app.status), (byStatus.get(String(app.status)) ?? 0) + 1);
    }
    console.log('Current application statuses:', Object.fromEntries(byStatus));

    const statusUpdates: Array<{ id: string; from: string; to: string }> = [];
    const enrollmentLinkUpdates: Array<{
      applicationId: string;
      enrollmentId: string;
    }> = [];
    const enrollmentBacklinks: Array<{ applicationId: string; enrollmentId: string }> = [];
    const issues: MigrationIssue[] = [];

    for (const app of allApps) {
      const appId = String(app._id);
      const status = String(app.status);
      const cycle = cycleById.get(String(app.evaluationCycleId));
      if (!cycle) {
        issues.push({ applicationId: appId, kind: 'CYCLE_MISSING', detail: status });
        continue;
      }
      if (SIMPLE_STATUS_MAP[status]) {
        statusUpdates.push({ id: appId, from: status, to: SIMPLE_STATUS_MAP[status] });
        continue;
      }
      if (status === 'CANCELLED') {
        issues.push({
          applicationId: appId,
          kind: 'CANCELLED_NEEDS_MANUAL_DECISION',
          detail: 'Hồ sơ CANCELLED phải được xử lý thủ công trước triển khai.',
        });
        continue;
      }
      if (['DRAFT', 'PENDING', 'NEEDS_SUPPLEMENT', 'REJECTED'].includes(status)) {
        if (!app.submittedAt && status !== 'DRAFT') {
          issues.push({
            applicationId: appId,
            kind: 'MISSING_SUBMISSION_EVIDENCE',
            detail: `Trạng thái ${status} nhưng thiếu submittedAt.`,
          });
        }
        continue;
      }
      if (CONFIRMATION_STATUSES.includes(status)) {
        continue;
      }
      if (status === 'APPROVED') {
        const decided = await decideApprovalConfirmation(
          app,
          cycle,
          enrollments,
          progressions,
          issues,
        );
        if (decided) {
          if (decided.to !== 'APPROVED') {
            statusUpdates.push({ id: appId, from: 'APPROVED', to: decided.to });
          }
          if (decided.enrollmentId && !app.enrollmentId) {
            enrollmentLinkUpdates.push({
              applicationId: appId,
              enrollmentId: decided.enrollmentId,
            });
          }
          if (decided.enrollmentId) {
            enrollmentBacklinks.push({
              applicationId: appId,
              enrollmentId: decided.enrollmentId,
            });
          }
        }
        continue;
      }
      issues.push({ applicationId: appId, kind: 'UNKNOWN_STATUS', detail: status });
    }

    console.log(`Planned status updates: ${statusUpdates.length}`);
    console.log(`Planned application enrollment links: ${enrollmentLinkUpdates.length}`);
    console.log(`Planned enrollment backlinks: ${enrollmentBacklinks.length}`);
    const staleResults = await applications.countDocuments({ result: { $exists: true } });
    console.log(`Applications still carrying the removed result field: ${staleResults}.`);
    console.log(`Issues: ${issues.length}`);
    for (const issue of issues) {
      console.log(`- [${issue.kind}] ${issue.applicationId}: ${issue.detail}`);
    }

    const blocking = issues.filter((i) =>
      [
        'CANCELLED_NEEDS_MANUAL_DECISION',
        'AMBIGUOUS_CONFIRMATION',
        'AMBIGUOUS_LINK',
        'CYCLE_MISSING',
      ].includes(i.kind),
    );
    if (!APPLY) {
      console.log('Dry run. Pass --apply to migrate.');
      if (blocking.length > 0) {
        console.log(`Blocking issues must be resolved before deploy: ${blocking.length}`);
        process.exitCode = 1;
      }
      return;
    }
    if (blocking.length > 0) {
      console.error(`Refusing to apply: ${blocking.length} blocking issue(s) unresolved.`);
      process.exitCode = 1;
      return;
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const staleResultIds = (
      await applications.find({ result: { $exists: true } }, { projection: { _id: 1 } }).toArray()
    ).map((d) => d._id);
    const affectedAppIds = [
      ...new Set([
        ...statusUpdates.map((u) => u.id),
        ...enrollmentLinkUpdates.map((u) => u.applicationId),
        ...staleResultIds.map(String),
      ]),
    ];
    const affectedEnrollmentIds = [
      ...new Set([
        ...enrollmentLinkUpdates.map((u) => u.enrollmentId),
        ...enrollmentBacklinks.map((u) => u.enrollmentId),
      ]),
    ];
    if (affectedAppIds.length > 0) {
      const docs = await applications.find({ _id: { $in: affectedAppIds } }).toArray();
      if (docs.length > 0) {
        await db.collection(`applications_backup_${stamp}`).insertMany(docs);
        console.log(`Backed up ${docs.length} applications to applications_backup_${stamp}.`);
      }
    }
    if (affectedEnrollmentIds.length > 0) {
      const docs = await enrollments.find({ _id: { $in: affectedEnrollmentIds } }).toArray();
      if (docs.length > 0) {
        await db.collection(`program_enrollments_backup_${stamp}`).insertMany(docs);
        console.log(`Backed up ${docs.length} enrollments to program_enrollments_backup_${stamp}.`);
      }
    }

    let appliedStatuses = 0;
    for (const update of statusUpdates) {
      const result = await applications.updateOne(
        { _id: update.id, status: update.from },
        { $set: { status: update.to } },
      );
      appliedStatuses += result.modifiedCount;
    }
    let appliedLinks = 0;
    for (const link of enrollmentLinkUpdates) {
      const result = await applications.updateOne(
        { _id: link.applicationId, enrollmentId: { $in: [null, undefined] } } as never,
        { $set: { enrollmentId: link.enrollmentId } },
      );
      appliedLinks += result.modifiedCount;
    }
    let appliedBacklinks = 0;
    for (const link of enrollmentBacklinks) {
      const result = await enrollments.updateOne(
        {
          _id: link.enrollmentId,
          $or: [{ admissionApplicationId: null }, { admissionApplicationId: { $exists: false } }],
        } as never,
        { $set: { admissionApplicationId: link.applicationId } },
      );
      appliedBacklinks += result.modifiedCount;
    }

    // Mốc khởi đầu đã biết cho hồ sơ chưa có lịch sử (không thuộc chuỗi hoàn tác).
    const finalApps = await applications
      .find({ _id: { $in: affectedAppIds } }, { projection: { _id: 1, status: 1 } })
      .toArray();
    let baselines = 0;
    for (const app of finalApps) {
      const existing = await transitions.countDocuments({ applicationId: String(app._id) });
      if (existing === 0) {
        await transitions.insertOne({
          _id: uuidv7(),
          action: 'BASELINE',
          actorUserId: null,
          applicationId: String(app._id),
          applicationVersion: null,
          createdAt: new Date(),
          fromStatus: String(app.status),
          reason: 'migration-baseline',
          revertedByTransitionId: null,
          revertsTransitionId: null,
          snapshot: {},
          toStatus: String(app.status),
          updatedAt: new Date(),
        });
        baselines += 1;
      }
    }

    console.log(
      `Applied status updates: ${appliedStatuses}, links: ${appliedLinks}, ` +
        `backlinks: ${appliedBacklinks}, baselines: ${baselines}.`,
    );

    // Gỡ trường result đã loại khỏi schema (lặp lại an toàn).
    const unsetResults = await applications.updateMany(
      { result: { $exists: true } },
      { $unset: { result: '' } },
    );
    console.log(`Removed stale result field from ${unsetResults.modifiedCount} applications.`);

    // Đối chiếu sau chuyển đổi.
    const remaining = await applications
      .aggregate<{ _id: string; count: number }>([
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ])
      .toArray();
    console.log(
      'Post-migration statuses:',
      Object.fromEntries(remaining.map((r) => [r._id, r.count])),
    );
    const leftovers = remaining.filter((r) =>
      ['AWAITING_SUBMISSION', 'SUBMITTED', 'UNDER_REVIEW', 'RESUBMITTED', 'SCORED'].includes(r._id),
    );
    if (leftovers.length > 0) {
      console.error('Old statuses remain:', leftovers);
      process.exitCode = 1;
    }
  } finally {
    await client.close();
  }
}

async function decideApprovalConfirmation(
  app: any,
  cycle: any,
  enrollments: any,
  progressions: any,
  issues: MigrationIssue[],
): Promise<{ enrollmentId?: string; to: string } | null> {
  const appId = String(app._id);
  const studentEnrollments = await enrollments
    .find({ programId: cycle.programId, studentId: app.studentId })
    .toArray();
  const programEnrollments = studentEnrollments.filter(
    (e: any) => String(e.programId) === String(cycle.programId),
  );
  if (cycle.type === 'ADMISSION' || cycle.type === 'SUPPLEMENTARY_RECRUITMENT') {
    const candidates = programEnrollments.filter((e: any) => e.classId);
    if (candidates.length === 0) {
      // Chưa xếp lớp: giữ APPROVED nhưng backfill liên kết tới enrollment
      // ACTIVE duy nhất cùng đợt (ví dụ từng bị bỏ lớp, classId=null) để bước
      // xác nhận sau này tái dùng đúng enrollment.
      const activeHere = programEnrollments.filter(
        (e: any) => String(e.entryCycleId ?? '') === String(cycle._id) && e.status === 'ACTIVE',
      );
      if (activeHere.length === 1 && !app.enrollmentId) {
        return { enrollmentId: String(activeHere[0]._id), to: 'APPROVED' };
      }
      if (activeHere.length > 1) {
        issues.push({
          applicationId: appId,
          kind: 'AMBIGUOUS_LINK',
          detail: `${activeHere.length} enrollment ACTIVE cùng đợt, không tự liên kết.`,
        });
        return null;
      }
      return { to: 'APPROVED' };
    }
    const linked = candidates.filter((e: any) => String(e.admissionApplicationId ?? '') === appId);
    const entry = candidates.filter((e: any) => String(e.entryCycleId ?? '') === String(cycle._id));
    const chosen =
      linked.length === 1 ? linked[0] : entry.length === 1 && linked.length === 0 ? entry[0] : null;
    if (!chosen) {
      issues.push({
        applicationId: appId,
        kind: 'AMBIGUOUS_CONFIRMATION',
        detail: `${candidates.length} enrollment có lớp, không xác định được nguồn.`,
      });
      return null;
    }
    return { enrollmentId: String(chosen._id), to: 'CLASS_ASSIGNED' };
  }
  const enrollment =
    (app.enrollmentId &&
      programEnrollments.find((e: any) => String(e._id) === String(app.enrollmentId))) ||
    (programEnrollments.length === 1 ? programEnrollments[0] : null);
  if (!enrollment) {
    issues.push({
      applicationId: appId,
      kind: 'AMBIGUOUS_LINK',
      detail: 'Không xác định được enrollment nguồn duy nhất.',
    });
    return null;
  }
  const progression = await progressions.findOne({
    enrollmentId: String(enrollment._id),
    evaluationCycleId: String(cycle._id),
  });
  if (cycle.type === 'PROMOTION') {
    if (progression && progression.decision === 'PROMOTED') {
      return { enrollmentId: String(enrollment._id), to: 'CONTINUED' };
    }
    return { to: 'APPROVED' };
  }
  if (cycle.type === 'COMPLETION') {
    if (
      enrollment.status === 'COMPLETED' ||
      (progression && progression.decision === 'COMPLETED')
    ) {
      return { enrollmentId: String(enrollment._id), to: 'COMPLETED' };
    }
    return { to: 'APPROVED' };
  }
  issues.push({ applicationId: appId, kind: 'UNKNOWN_CYCLE_TYPE', detail: String(cycle.type) });
  return null;
}

migrate().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
