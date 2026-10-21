import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../../enrollments/schemas/program-enrollment.schema';
import { type FacultyDocument, FacultyEntity } from '../../programs/schemas/faculty.schema';
import { type ProgramDocument, ProgramEntity } from '../../programs/schemas/program.schema';
import { scoreCriterion } from '../../scoring/criterion-scoring';
import { fromDecimal128 } from '../../scoring/decimal-score.util';
import {
  type EvaluationCriterionDocument,
  EvaluationCriterionEntity,
} from '../../scoring/schemas/scoring-criteria.schema';
import { compactIdStrings } from '../lib/achievement-utils';
import { isApplicationAchievementsMigrated } from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';

/**
 * Làm giàu danh sách hồ sơ cho cán bộ: batch-load sinh viên/chu trình/
 * chương trình/khoa/minh chứng/nhập học rồi map từng dòng kèm điểm hệ thống
 * tính lại. Được ReviewerApplicationsService gọi sau phân trang.
 */
@Injectable()
export class ReviewerListEnrichService {
  constructor(
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly programEnrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
  ) {}

  async enrichApplications(
    applications: any[],
    criterionContext: {
      criterionCode: string | null;
      criterionScores: Map<
        string,
        { status: string; score: number; hasSubmission: boolean }
      > | null;
      criterionDetailsByAppId: Map<
        string,
        { attributes: Record<string, unknown>; fileCount: number }
      > | null;
    },
  ): Promise<any[]> {
    const { criterionCode, criterionScores, criterionDetailsByAppId } = criterionContext;
    const resultList: any[] = [];

    // Batch load sinh viên 1 lần (fix N+1: trước đây mỗi hồ sơ 1 query).
    const pageStudentIds = compactIdStrings(applications.map((app: any) => app.studentId));
    const pageStudents =
      pageStudentIds.length > 0
        ? await this.authUserModel
            .find({ _id: { $in: pageStudentIds } })
            .lean()
            .exec()
        : [];
    const studentById = new Map(pageStudents.map((s: any) => [String(s._id), s]));

    const cyclesCache = new Map<string, any>();
    const programsCache = new Map<string, any>();
    const facultiesCache = new Map<string, any>();

    // Pre-warm cycles/programs/faculties bằng 3 query $in thay vì N query.
    if (applications.length > 0) {
      const cycleIds = compactIdStrings(applications.map((app: any) => app.evaluationCycleId));
      const cycles = await this.evaluationCycleModel
        .find({ _id: { $in: cycleIds } })
        .lean()
        .exec();
      for (const cycle of cycles) {
        cyclesCache.set(String((cycle as any)._id), cycle);
      }
      const programIds = compactIdStrings(cycles.map((cycle: any) => cycle.programId));
      if (programIds.length > 0) {
        const programs = await this.programModel
          .find({ _id: { $in: programIds } })
          .lean()
          .exec();
        for (const program of programs) {
          programsCache.set(String((program as any)._id), program);
        }
        const facultyIds = compactIdStrings(programs.map((program: any) => program.facultyId));
        if (facultyIds.length > 0) {
          const faculties = await this.facultyModel
            .find({ _id: { $in: facultyIds } })
            .lean()
            .exec();
          for (const faculty of faculties) {
            facultiesCache.set(String((faculty as any)._id), faculty);
          }
        }
      }
    }

    // Minh chứng của toàn bộ hồ sơ trong danh sách (1 query duy nhất) để tính
    // lại tổng điểm tự động cho các hồ sơ nộp trước khi hệ thống lưu điểm lúc
    // nộp (stored totalScore = 0). Chỉ đọc, không ghi.
    const linksByApplication = new Map<string, any[]>();
    const unmigratedAppIds: string[] = [];
    for (const app of applications) {
      if (isApplicationAchievementsMigrated(app)) {
        linksByApplication.set(String(app._id), (app.attachedAchievements ?? []) as any[]);
      } else {
        unmigratedAppIds.push(String(app._id));
      }
    }
    if (unmigratedAppIds.length > 0) {
      const allLinks = await this.applicationAchievementModel
        .find({ applicationId: { $in: unmigratedAppIds } })
        .lean()
        .exec();
      for (const link of allLinks) {
        const key = String(link.applicationId);
        const bucket = linksByApplication.get(key);
        if (bucket) {
          bucket.push(link);
        } else {
          linksByApplication.set(key, [link]);
        }
      }
    }
    const criteriaByVersion = new Map<string, any[]>();

    // Sinh viên nào đã vào lớp (enrollment ACTIVE + có classId) — gom theo chương trình để
    // gắn nhãn "Đã vào lớp" mà không cần N+1 query.
    // Bỏ khỏi lớp chỉ set classId=null (giữ ACTIVE) nên phải lọc classId ở đây.
    const enrolledKeys = new Set<string>();
    if (applications.length > 0) {
      const programByCycle = new Map<string, string>();
      const missingCycleIds: string[] = [];
      for (const app of applications) {
        const cId = String(app.evaluationCycleId);
        const cached = cyclesCache.get(cId);
        if (cached?.programId) {
          programByCycle.set(cId, String(cached.programId));
        } else if (!cached && !missingCycleIds.includes(cId)) {
          missingCycleIds.push(cId);
        }
      }
      if (missingCycleIds.length > 0) {
        const fetchedCycles = await this.evaluationCycleModel
          .find({ _id: { $in: missingCycleIds } })
          .select({ programId: 1 })
          .lean()
          .exec();
        for (const item of fetchedCycles) {
          programByCycle.set(String((item as any)._id), String((item as any).programId));
        }
      }
      const studentIdsByProgram = new Map<string, Set<string>>();
      for (const app of applications) {
        const programId = programByCycle.get(String(app.evaluationCycleId));
        if (!programId || !app.studentId) {
          continue;
        }
        let bucket = studentIdsByProgram.get(programId);
        if (!bucket) {
          bucket = new Set<string>();
          studentIdsByProgram.set(programId, bucket);
        }
        bucket.add(String(app.studentId));
      }

      const orConditions = Array.from(studentIdsByProgram.entries()).map(
        ([programId, studentIds]) => ({
          programId,
          studentId: { $in: Array.from(studentIds) },
        }),
      );

      if (
        this.programEnrollmentModel &&
        typeof this.programEnrollmentModel.find === 'function' &&
        orConditions.length > 0
      ) {
        const actives = await this.programEnrollmentModel
          .find(
            orConditions.length === 1
              ? { status: 'ACTIVE', ...orConditions[0] }
              : { status: 'ACTIVE', $or: orConditions },
          )
          .select({ classId: 1, programId: 1, studentId: 1 })
          .lean()
          .exec();
        for (const enrollment of actives) {
          if (!enrollment.classId) {
            continue;
          }
          enrolledKeys.add(`${String(enrollment.programId)}:::${String(enrollment.studentId)}`);
        }
      }
    }

    for (const app of applications) {
      const student = studentById.get(String(app.studentId));

      let cycle = cyclesCache.get(app.evaluationCycleId);
      if (!cycle) {
        cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
        if (cycle) {
          cyclesCache.set(app.evaluationCycleId, cycle);
        }
      }

      let program: any = null;
      let faculty: any = null;
      if (cycle?.programId) {
        program = programsCache.get(cycle.programId);
        if (!program) {
          program = await this.programModel.findById(cycle.programId).exec();
          if (program) {
            programsCache.set(cycle.programId, program);
          }
        }
        if (program?.facultyId) {
          faculty = facultiesCache.get(program.facultyId);
          if (!faculty) {
            faculty = await this.facultyModel.findById(program.facultyId).exec();
            if (faculty) {
              facultiesCache.set(program.facultyId, faculty);
            }
          }
        }
      }

      // Hồ sơ chưa từng được chấm thủ công (stored total = 0, không có dòng
      // điểm thủ công) thì tính lại tổng điểm tự động ngay lúc đọc để cột
      // HỆ THỐNG CHẤM hiển thị đúng. Hồ sơ đã có điểm thủ công/quyết định thì
      // giữ nguyên điểm đã lưu.
      let displayTotalScore = fromDecimal128(app.totalScore as never);
      const storedBreakdown = Array.isArray(app.scoreBreakdown) ? app.scoreBreakdown : [];
      const hasManualScore = storedBreakdown.some((row: any) => row.isAutoScored === false);
      if (!hasManualScore && !(displayTotalScore > 0) && cycle?.scoringRuleSetVersionId) {
        const versionKey = String(cycle.scoringRuleSetVersionId);
        let versionCriteria = criteriaByVersion.get(versionKey);
        if (!versionCriteria) {
          versionCriteria = await this.criterionModel
            .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId })
            .lean()
            .exec();
          criteriaByVersion.set(versionKey, versionCriteria);
        }
        const appLinks = linksByApplication.get(String(app._id)) ?? [];
        if (appLinks.length > 0 && versionCriteria.length > 0) {
          let liveTotal = 0;
          for (const criterion of versionCriteria) {
            const matches = appLinks.filter((link) => link.criterionCode === criterion.code);
            liveTotal += Number(scoreCriterion(criterion as any, matches as any).score) || 0;
          }
          displayTotalScore = Math.round(liveTotal * 100) / 100;
        }
      }

      const resolvedProgramId = String(program?._id ?? cycle?.programId ?? '');
      const criterionState =
        criterionCode && criterionScores ? criterionScores.get(String(app._id)) : undefined;
      const criterionDetails =
        criterionCode && criterionDetailsByAppId
          ? criterionDetailsByAppId.get(String(app._id))
          : undefined;
      resultList.push({
        id: app._id,
        enrolled: enrolledKeys.has(`${resolvedProgramId}:::${String(app.studentId)}`),
        ...(criterionCode
          ? {
              criterionCode,
              criterionScore: criterionState?.score ?? 0,
              criterionStatus: criterionState?.status ?? 'NOT_SUBMITTED',
              criterionHasSubmission: criterionState?.hasSubmission ?? false,
              criterionAttributes: criterionDetails?.attributes ?? {},
              criterionFileCount: criterionDetails?.fileCount ?? 0,
            }
          : {}),
        studentId: app.studentId,
        studentName:
          student?.name ??
          (app.applicationForm as any)?.fullName ??
          (app.studentProfileSnapshot as any)?.fullName ??
          (app.studentProfileSnapshot as any)?.name ??
          'Sinh viên',
        studentCode:
          student?.institutionalCode ??
          (app.applicationForm as any)?.studentCode ??
          (app.studentProfileSnapshot as any)?.studentCode ??
          (app.studentProfileSnapshot as any)?.institutionalCode ??
          '—',
        studentEmail:
          student?.institutionalEmail ??
          student?.email ??
          (app.applicationForm as any)?.email ??
          (app.studentProfileSnapshot as any)?.email ??
          null,
        studentPhone:
          student?.phone ??
          (app.applicationForm as any)?.phone ??
          (app.studentProfileSnapshot as any)?.phone ??
          null,
        cycleId: app.evaluationCycleId,
        cycleName: cycle?.name ?? 'Đợt xét tuyển KSTN',
        cycleStatus: cycle?.status ?? null,
        academicYear: cycle?.academicYear ?? null,
        programId: program?._id ?? cycle?.programId ?? null,
        programName: program?.name ?? 'Chương trình KSTN',
        programCode: program?.code ?? '',
        facultyId: faculty?._id ?? program?.facultyId ?? null,
        facultyName: faculty?.name ?? 'Khoa đào tạo',
        status: app.status,
        outcomeStatus: app.outcomeStatus ?? null,
        totalScore: displayTotalScore,
        rank: app.rank,
        requiresCriteriaResubmission: app.requiresCriteriaResubmission === true,
        submittedAt: app.submittedAt?.toISOString() ?? null,
        resubmitCount: app.resubmitCount ?? 0,
        lastResubmittedAt: app.lastResubmittedAt
          ? new Date(app.lastResubmittedAt).toISOString()
          : null,
        updatedAt: app.updatedAt?.toISOString() ?? null,
      });
    }
    return resultList;
  }
}
