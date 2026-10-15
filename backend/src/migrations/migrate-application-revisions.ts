import 'dotenv/config';

import { createHash } from 'node:crypto';

import { MongoClient } from 'mongodb';
import { v7 as uuidv7 } from 'uuid';

/**
 * Backfill revision cho luồng nộp lại có chọn lọc:
 * - applications: submissionRevision (1 khi đã nộp thành công, 0 khi còn nháp),
 *   reviewRevision 0, draftRevision 0.
 * - application_achievements: contentFingerprint dựng từ snapshot đã lưu
 *   (attributes + fileId/checksum đã chuẩn hóa; bỏ URL tạm, thứ tự file,
 *   trạng thái/nhận xét review, timestamp).
 * - application_submissions: baseline snapshot bất biến cho hồ sơ đã nộp từ dữ
 *   liệu đang lưu (đánh dấu isBaseline, KHÔNG gọi là bản nộp gốc được phục
 *   dựng nếu dữ liệu trước đây đã bị thay đổi).
 *
 * Không suy đoán lịch sử không có bằng chứng. Dữ liệu lịch sử không nhất quán
 * (classId trỏ lớp đã xóa, phân lớp đã hết hiệu lực, REMOVED còn classId) chỉ
 * được báo trong dry-run để xử lý theo nguồn phân lớp chuẩn.
 *
 * Mặc định chỉ kiểm tra trước (dry-run). Truyền --apply để ghi dữ liệu.
 * Chạy lại an toàn: chỉ chạm bản ghi còn thiếu trường, chỉ ghi baseline/
 * fingerprint khi chưa có. Trước khi ghi, script sao lưu các document bị ảnh
 * hưởng vào collection backup có hậu tố thời gian.
 */
const APPLY = process.argv.includes('--apply');

const SUBMITTED_STATUSES = [
  'PENDING',
  'NEEDS_SUPPLEMENT',
  'APPROVED',
  'REJECTED',
  'CLASS_ASSIGNED',
  'CONTINUED',
  'COMPLETED',
];

interface MigrationIssue {
  applicationId: string;
  kind: string;
  detail: string;
}

function normalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    const serialized = value.map((item) => JSON.stringify(normalizeValue(item)) ?? '');
    serialized.sort();
    return serialized;
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(record)
      .filter(
        (k) => !['url', 'reviewStatus', 'reviewerComment', 'createdAt', 'updatedAt'].includes(k),
      )
      .sort()) {
      result[key] = normalizeValue(record[key]);
    }
    return result;
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  return value ?? null;
}

function fingerprintOf(snapshot: Record<string, unknown>, criterionCode: string): string {
  const files = Array.isArray(snapshot.files)
    ? (snapshot.files as Array<Record<string, unknown>>)
        .map((f) => ({ checksum: String(f?.checksum ?? ''), fileId: String(f?.fileId ?? '') }))
        .sort((a, b) => `${a.fileId}:${a.checksum}`.localeCompare(`${b.fileId}:${b.checksum}`))
    : [];
  const normalized = {
    attributes: normalizeValue(snapshot.attributes ?? {}),
    criterionCode: String(criterionCode ?? '')
      .trim()
      .toUpperCase(),
    files,
    level: normalizeValue(snapshot.level),
    numericValue: normalizeValue(snapshot.numericValue),
    textValue: normalizeValue(snapshot.textValue),
  };
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

async function migrate() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required for the application revision migration.');
  }
  const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 10_000 });
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DATABASE || undefined);
    const applications = db.collection<any>('applications');
    const links = db.collection<any>('application_achievements');
    const submissions = db.collection<any>('application_submissions');
    const enrollments = db.collection<any>('program_enrollments');
    const classes = db.collection<any>('program_classes');

    const allApps = await applications.find({}).toArray();
    console.log(`Applications: ${allApps.length}`);

    const missingRevision = await applications
      .countDocuments({ submissionRevision: { $exists: false } })
      .catch(() => allApps.length);
    console.log(`Applications missing submissionRevision: ${missingRevision}.`);

    const issues: MigrationIssue[] = [];
    let plannedAppUpdates = 0;
    let plannedBaselines = 0;
    let plannedFingerprints = 0;
    let paperApps = 0;
    let historicalAttempts = 0;

    const classIds = new Set<string>();
    for (const app of allApps) {
      if (app.submissionMethod === 'PAPER') {
        paperApps += 1;
      }
      if ((app.attemptNumber ?? 1) > 1) {
        historicalAttempts += 1;
      }
      if (app.submissionRevision === undefined) {
        plannedAppUpdates += 1;
      }
      const submitted =
        SUBMITTED_STATUSES.includes(String(app.status)) &&
        app.submittedAt !== null &&
        app.submittedAt !== undefined;
      if (submitted) {
        const existingBaseline = await submissions.countDocuments({
          applicationId: String(app._id),
        });
        if (existingBaseline === 0) {
          const appLinks = await links.find({ applicationId: String(app._id) }).toArray();
          if (appLinks.length === 0) {
            issues.push({
              applicationId: String(app._id),
              detail: `Trạng thái ${String(app.status)} nhưng không còn dòng thành tích để dựng baseline.`,
              kind: 'MISSING_SUBMISSION_EVIDENCE',
            });
          } else {
            plannedBaselines += 1;
          }
        }
      }
    }

    const linksMissingFingerprint = await links.countDocuments({
      $or: [{ contentFingerprint: null }, { contentFingerprint: { $exists: false } }],
    });
    plannedFingerprints = linksMissingFingerprint;
    console.log(`Application links missing contentFingerprint: ${linksMissingFingerprint}.`);

    // Phân lớp hiện hành không nhất quán: ACTIVE + classId trỏ lớp đã xóa.
    const activeWithClass = await enrollments
      .find({ classId: { $ne: null }, status: 'ACTIVE' })
      .project({ _id: 1, classId: 1, programId: 1, studentId: 1 })
      .toArray();
    for (const enrollment of activeWithClass) {
      classIds.add(String(enrollment.classId));
    }
    const existingClasses = new Set(
      (
        await classes
          .find({ _id: { $in: [...classIds] } })
          .project({ _id: 1 })
          .toArray()
      ).map((c) => String(c._id)),
    );
    let danglingClassLinks = 0;
    for (const enrollment of activeWithClass) {
      if (!existingClasses.has(String(enrollment.classId))) {
        danglingClassLinks += 1;
        issues.push({
          applicationId: String(enrollment.studentId),
          detail: `Enrollment ${String(enrollment._id)} ACTIVE trỏ lớp đã xóa ${String(enrollment.classId)}. Không tự đoán bằng status hồ sơ; xử lý theo nguồn phân lớp chuẩn.`,
          kind: 'DANGLING_CLASS_ASSIGNMENT',
        });
      }
    }
    const legacyRemovedWithClass = await enrollments.countDocuments({
      classId: { $ne: null },
      status: 'REMOVED',
    });
    console.log(`Dangling class assignments: ${danglingClassLinks}.`);
    console.log(`Legacy REMOVED enrollments still carrying classId: ${legacyRemovedWithClass}.`);
    console.log(
      `Paper applications: ${paperApps}. Historical attempts (attemptNumber > 1): ${historicalAttempts}.`,
    );
    console.log(`Planned application revision updates: ${plannedAppUpdates}.`);
    console.log(`Planned baseline snapshots: ${plannedBaselines}.`);
    console.log(`Planned fingerprint backfills: ${plannedFingerprints}.`);
    console.log(`Issues: ${issues.length}`);
    for (const issue of issues.slice(0, 200)) {
      console.log(`- [${issue.kind}] ${issue.applicationId}: ${issue.detail}`);
    }
    if (issues.length > 200) {
      console.log(`... and ${issues.length - 200} more issues.`);
    }

    if (!APPLY) {
      console.log('Dry run. Pass --apply to migrate.');
      return;
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const appsToTouch = await applications
      .find({ submissionRevision: { $exists: false } })
      .project({ _id: 1 })
      .toArray();
    if (appsToTouch.length > 0) {
      const docs = await applications
        .find({ _id: { $in: appsToTouch.map((d) => d._id) } })
        .toArray();
      await db.collection(`applications_backup_${stamp}`).insertMany(docs);
      console.log(`Backed up ${docs.length} applications to applications_backup_${stamp}.`);
    }
    const linksToTouch = await links
      .find({ $or: [{ contentFingerprint: null }, { contentFingerprint: { $exists: false } }] })
      .project({ _id: 1 })
      .toArray();
    if (linksToTouch.length > 0) {
      const docs = await links.find({ _id: { $in: linksToTouch.map((d) => d._id) } }).toArray();
      await db.collection(`application_achievements_backup_${stamp}`).insertMany(docs);
      console.log(
        `Backed up ${docs.length} application_achievements to application_achievements_backup_${stamp}.`,
      );
    }

    let appliedApps = 0;
    for (const app of allApps) {
      if (app.submissionRevision !== undefined) {
        continue;
      }
      const submitted =
        SUBMITTED_STATUSES.includes(String(app.status)) &&
        app.submittedAt !== null &&
        app.submittedAt !== undefined;
      const result = await applications.updateOne(
        { _id: app._id, submissionRevision: { $exists: false } },
        {
          $set: {
            draftRevision: 0,
            reviewRevision: 0,
            submissionRevision: submitted ? 1 : 0,
          },
        },
      );
      appliedApps += result.modifiedCount;
    }
    console.log(`Applied application revision defaults: ${appliedApps}.`);

    // Baseline snapshot từ dữ liệu đang lưu cho hồ sơ đã nộp (idempotent).
    let appliedBaselines = 0;
    for (const app of allApps) {
      const submitted =
        SUBMITTED_STATUSES.includes(String(app.status)) &&
        app.submittedAt !== null &&
        app.submittedAt !== undefined;
      if (!submitted) {
        continue;
      }
      const existingBaseline = await submissions.countDocuments({
        applicationId: String(app._id),
      });
      if (existingBaseline > 0) {
        continue;
      }
      const appLinks = await links.find({ applicationId: String(app._id) }).toArray();
      if (appLinks.length === 0) {
        continue;
      }
      const grouped = new Map<string, string[]>();
      for (const link of appLinks) {
        const items = grouped.get(String(link.criterionCode)) ?? [];
        items.push(String(link.sourceAchievementId));
        grouped.set(String(link.criterionCode), items);
      }
      await submissions.updateOne(
        { applicationId: String(app._id), submissionRevision: 1 },
        {
          $setOnInsert: {
            _id: uuidv7(),
            achievements: appLinks.map((link) => ({
              achievementSnapshot: link.achievementSnapshot ?? {},
              contentFingerprint:
                link.contentFingerprint ??
                fingerprintOf(
                  (link.achievementSnapshot ?? {}) as Record<string, unknown>,
                  String(link.criterionCode),
                ),
              criterionCode: link.criterionCode,
              lineId: String(link._id),
              reviewStatus: link.reviewStatus,
              reviewerComment: link.reviewerComment ?? null,
              sourceAchievementId: String(link.sourceAchievementId),
            })),
            applicationForm: app.applicationForm ?? null,
            applicationId: String(app._id),
            applicationStatus: String(app.status),
            createdAt: new Date(),
            decisionReason: app.decisionReason ?? null,
            isBaseline: true,
            selections: [...grouped].map(([criterionCode, achievementIds]) => ({
              achievementIds,
              criterionCode,
            })),
            submissionRevision: 1,
            submittedAt: app.submittedAt ?? null,
            submittedByUserId: null,
            updatedAt: new Date(),
          },
        },
        { upsert: true },
      );
      appliedBaselines += 1;
    }
    console.log(`Applied baseline snapshots: ${appliedBaselines}.`);

    let appliedFingerprints = 0;
    const batch = await links
      .find({ $or: [{ contentFingerprint: null }, { contentFingerprint: { $exists: false } }] })
      .toArray();
    for (const link of batch) {
      const result = await links.updateOne(
        {
          _id: link._id,
          $or: [{ contentFingerprint: null }, { contentFingerprint: { $exists: false } }],
        } as never,
        {
          $set: {
            contentFingerprint: fingerprintOf(
              (link.achievementSnapshot ?? {}) as Record<string, unknown>,
              String(link.criterionCode),
            ),
            isResubmitted: link.isResubmitted ?? false,
          },
        },
      );
      appliedFingerprints += result.modifiedCount;
    }
    console.log(`Applied fingerprint backfills: ${appliedFingerprints}.`);
  } finally {
    await client.close();
  }
}

migrate().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
