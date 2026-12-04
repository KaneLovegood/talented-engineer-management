import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Connection, Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import { isRosterCycleType } from '../../cycles/cycle-type';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../../enrollments/schemas/program-enrollment.schema';
import {
  getProgramClasses,
  type ProgramDocument,
  ProgramEntity,
} from '../../programs/schemas/program.schema';
import {
  getVersionCriteria,
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
  type VersionCriterionRecord,
} from '../../scoring/schemas/scoring-set-version.schema';
import {
  type EligibilityBlockedReasonCode,
  isAdmissionCycleType,
  resolveApplicationEligibility,
} from '../application-eligibility';
import { canSubmitApplication } from '../application-workflow';
import { DRAFT_APPLICATION_STATUSES } from '../constants/application-status.constants';
import {
  type ApplicationDocument,
  ApplicationEntity,
  type ApplicationStatus,
} from '../schemas/application.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';

/**
 * Tra cứu dùng chung cho luồng hồ sơ sinh viên: tải đợt, ứng viên hiện tại,
 * tiêu chí, phân lớp và capability hiển thị. Được AchievementsService
 * (facade) khởi tạo nội bộ; các service draft/submit/query/view gọi qua
 * facade delegate trong lúc chờ tách tiếp.
 */
@Injectable()
export class ApplicationLookupService {
  constructor(
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly programEnrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly connection: Connection,
    @Optional()
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel?: Model<AuthUserDocument>,
  ) {}

  private normalizeCohort(cohort: string | null | undefined): string | null {
    if (!cohort) {
      return null;
    }
    const trimmed = cohort.trim().toUpperCase();
    const digits = trimmed.replace(/^K/i, '');
    return digits ? `K${digits}` : trimmed;
  }

  async resolveStudentCohort(user: AuthUser): Promise<string | null> {
    try {
      const authUserModel =
        this.authUserModel ??
        (this.connection?.models?.[AuthUserEntity.name] as Model<AuthUserDocument> | undefined);
      if (authUserModel) {
        const authUser = await authUserModel
          .findById(user.id)
          .select({ 'studentProfile.cohort': 1 })
          .lean()
          .exec();
        const cohort = authUser?.studentProfile?.cohort;
        if (cohort) {
          const norm = this.normalizeCohort(cohort);
          if (norm) {
            return norm;
          }
        }
      }
    } catch {
      // Continue to fallback
    }

    const code = user.institutionalCode?.trim();
    if (code) {
      const matchK = /^K(\d+)$/i.exec(code);
      if (matchK) {
        return `K${matchK[1]}`;
      }
      const prefix = Number.parseInt(code.slice(0, 2), 10);
      if (!Number.isNaN(prefix) && code.length >= 2) {
        const entryYear = 2000 + prefix;
        const cohortNum = 18 + (entryYear - 2022);
        if (cohortNum > 0) {
          return `K${cohortNum}`;
        }
      }
    }

    return null;
  }

  async loadCycleForStudent(
    user: AuthUser,
    cycleId: string,
    options?: {
      allowSupplement?: boolean;
      checkUniqueActiveProgramApplication?: boolean;
      allowClosed?: boolean;
    },
  ): Promise<EvaluationCycleDocument> {
    const cycle = await this.evaluationCycleModel.findById(cycleId).exec();
    if (!cycle || cycle.endReason === 'CANCELLED') {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    if (!options?.allowClosed) {
      await this.assertCycleAcceptsApplications(user.id, cycle, options?.allowSupplement);
    }
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    if (!program) {
      throw new ForbiddenException({
        code: 'CYCLE_NOT_ELIGIBLE',
        message: 'Bạn không thuộc ngành/chương trình của đợt xét duyệt này.',
      });
    }
    if (isRosterCycleType(cycle.type)) {
      const rosterApplication = await this.findCurrentApplication(cycle._id, user.id, {
        select: { _id: 1, enrollmentId: 1 },
      });
      if (rosterApplication?.enrollmentId) {
        const enrollment = await this.programEnrollmentModel
          .findOne({ _id: rosterApplication.enrollmentId, studentId: user.id })
          .select({ _id: 1 })
          .lean()
          .exec();
        if (enrollment) {
          return cycle;
        }
      }
      const activeEnrollment = await this.programEnrollmentModel
        .findOne({ programId: cycle.programId, studentId: user.id, status: 'ACTIVE' })
        .select({ _id: 1 })
        .lean()
        .exec();
      if (!activeEnrollment) {
        throw new ForbiddenException({
          code: 'CYCLE_NOT_IN_ROSTER',
          message: 'Bạn không thuộc danh sách xét duyệt của đợt này.',
        });
      }
      return cycle;
    }
    const inDirectProgram = user.programIds.includes(cycle.programId);
    const inMajor = (user.majorCodes || []).includes(program.majorCode);
    const facultyConsistent =
      !(user.facultyCodes || []).length ||
      !program.facultyCode ||
      (user.facultyCodes || []).includes(program.facultyCode);
    if ((!inDirectProgram && !inMajor) || (!inDirectProgram && !facultyConsistent)) {
      throw new ForbiddenException({
        code: 'CYCLE_NOT_ELIGIBLE',
        message: 'Bạn không thuộc ngành/chương trình của đợt xét duyệt này.',
      });
    }
    if (!inDirectProgram) {
      const studentCohort = await this.resolveStudentCohort(user);
      if (studentCohort && program.entryCohortCode) {
        const normProgramCohort = this.normalizeCohort(program.entryCohortCode);
        if (normProgramCohort && normProgramCohort !== studentCohort) {
          const hasApplication = await this.applicationModel.exists({
            evaluationCycleId: cycle._id,
            studentId: user.id,
          });
          if (!hasApplication) {
            throw new ForbiddenException({
              code: 'CYCLE_NOT_ELIGIBLE',
              message: 'Bạn không thuộc khóa của đợt xét duyệt này.',
            });
          }
        }
      }
    }
    // Chỉ chặn đợt ADMISSION khi sinh viên hiện đang có phân lớp KSTN trong
    // database (enrollment ACTIVE + classId trỏ lớp còn tồn tại). ACTIVE với
    // classId null, lastClassId, lịch sử từng xếp lớp hay application.status
    // đều không gây chặn. Hồ sơ lịch sử vẫn được xem.
    if (isAdmissionCycleType(cycle.type)) {
      const currentAssignment = await this.findCurrentClassAssignment(user.id);
      if (currentAssignment) {
        const hasApplication = await this.applicationModel.exists({
          evaluationCycleId: cycle._id,
          studentId: user.id,
        });
        if (!hasApplication && !options?.allowClosed) {
          throw new ForbiddenException({
            code: 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT',
            message:
              'Bạn đang có lớp KSTN nên không thể nộp hồ sơ xét tuyển đầu vào. Hồ sơ lịch sử vẫn xem được.',
          });
        }
      }
    }
    if (options?.checkUniqueActiveProgramApplication) {
      const otherApplications = await this.applicationModel
        .find({
          evaluationCycleId: { $ne: cycleId },
          status: {
            $in: [
              'PENDING',
              'NEEDS_SUPPLEMENT',
              'APPROVED',
              'CLASS_ASSIGNED',
              'CONTINUED',
              'COMPLETED',
            ],
          },
          studentId: user.id,
        })
        .lean()
        .exec();

      for (const existing of otherApplications) {
        const existingCycle = await this.evaluationCycleModel
          .findById(existing.evaluationCycleId)
          .lean()
          .exec();
        if (
          existingCycle?.programId === cycle.programId &&
          existingCycle?.status === 'IN_PROGRESS'
        ) {
          throw new ConflictException({
            code: 'APPLICATION_ALREADY_EXISTS_IN_PROGRAM',
            message: `Bạn đã nộp một hồ sơ xét tuyển trong chương trình này ở đợt "${existingCycle.name}".`,
          });
        }
      }
    }
    return cycle;
  }

  private async assertCycleAcceptsApplications(
    studentId: string,
    cycle: EvaluationCycleDocument,
    allowSupplement = false,
  ): Promise<void> {
    const now = Date.now();
    if (cycle.status !== 'IN_PROGRESS' || now < cycle.applicationStartAt.getTime()) {
      throw new ForbiddenException('Đợt xét tuyển đã kết thúc thời gian đăng ký');
    }
    if (now >= cycle.applicationEndAt.getTime()) {
      if (allowSupplement) {
        const current = await this.findCurrentApplication(cycle._id, studentId, {
          select: { requiresCriteriaResubmission: 1, status: 1 },
        });
        if (
          current &&
          (current.status === 'NEEDS_SUPPLEMENT' || current.requiresCriteriaResubmission === true)
        ) {
          return;
        }
      }
      throw new ForbiddenException('Đợt xét tuyển đã kết thúc thời gian đăng ký');
    }
  }

  async getCycleCriteria(cycle: EvaluationCycleDocument): Promise<VersionCriterionRecord[]> {
    if (Array.isArray(cycle.scoringRuleSetSnapshot?.criteria)) {
      return [
        ...(cycle.scoringRuleSetSnapshot.criteria as unknown as VersionCriterionRecord[]),
      ].sort((a, b) => String(a.code ?? '').localeCompare(String(b.code ?? '')));
    }
    if (!cycle.scoringRuleSetVersionId) {
      return [];
    }
    const version = await this.ruleSetVersionModel
      .findById(cycle.scoringRuleSetVersionId)
      .select({ criteria: 1 })
      .lean()
      .exec();
    return getVersionCriteria(version).sort((a, b) => a.code.localeCompare(b.code));
  }

  /**
   * The attempt the student is working on: the highest attempt number inside the
   * cycle. Deliberately not ordered by updatedAt, because a historical record can
   * be touched by unrelated work.
   */
  async findCurrentApplication(
    cycleId: string,
    studentId: string,
    options?: { select?: Record<string, 1>; session?: ClientSession },
  ) {
    const query = this.applicationModel
      .findOne({ evaluationCycleId: cycleId, studentId })
      .sort({ attemptNumber: -1 });
    if (options?.select) {
      query.select(options.select);
    }
    if (options?.session) {
      query.session(options.session);
    }
    return query.exec();
  }

  /**
   * A record can be corrected while it is a draft, while a supplement is awaited,
   * while it is submitted and awaiting review, or while it holds a decision that
   * is still reopenable (approved / needs-supplement / rejected) inside a
   * running cycle. A confirmed record (class assigned / continued / completed)
   * never re-enters editing.
   */
  isApplicationEditable(application: { requiresCriteriaResubmission?: boolean; status: string }) {
    if (DRAFT_APPLICATION_STATUSES.includes(application.status as ApplicationStatus)) {
      return true;
    }
    // PENDING: hồ sơ đã nộp chờ duyệt được sửa + nộp lại. APPROVED /
    // NEEDS_SUPPLEMENT / REJECTED: được sửa + nộp lại trên cùng hồ sơ khi còn
    // hạn và còn đủ điều kiện (guard deadline + guard phân lớp ở call-site).
    return ['PENDING', 'NEEDS_SUPPLEMENT', 'REJECTED'].includes(application.status);
  }

  /**
   * Phân lớp KSTN hiện hành của sinh viên: enrollment ACTIVE có classId trỏ tới
   * lớp còn tồn tại trong database. Không dùng lastClassId, lịch sử từng xếp
   * lớp hay application.status. Dữ liệu lịch sử không nhất
   * quán (classId trỏ lớp đã xóa) không được coi là phân lớp hiện hành và được
   * báo trong migration dry-run để xử lý theo nguồn phân lớp chuẩn.
   */
  async findCurrentClassAssignment(
    studentId: string,
    session?: ClientSession,
  ): Promise<{ classId: string; enrollmentId: string; programId: string } | null> {
    const query = this.programEnrollmentModel.find({
      classId: { $ne: null },
      status: 'ACTIVE',
      studentId,
    });
    if (session) {
      query.session(session);
    }
    const enrollments = await query.lean().exec();
    for (const enrollment of enrollments ?? []) {
      const classId = enrollment.classId as string | null;
      if (!classId) {
        continue;
      }
      const programQuery = this.programModel.findById(enrollment.programId).select({ classes: 1 });
      if (session) {
        programQuery.session(session);
      }
      const program = await programQuery.lean().exec();
      const hasProgramClass = getProgramClasses(program).some((cls) => cls._id === classId);
      if (hasProgramClass) {
        return {
          classId,
          enrollmentId: String(enrollment._id),
          programId: enrollment.programId as string,
        };
      }
    }
    return null;
  }

  /**
   * Capability hiển thị cho frontend: quyền sửa/nộp do backend tính, tách
   * quyền đọc lịch sử khỏi quyền ghi.
   */
  async resolveStudentCapability(
    user: AuthUser,
    cycle: { _id: string; programId: string; status: string; type: string },
    application: { requiresCriteriaResubmission?: boolean; status: string } | null,
    program: { facultyCode?: string | null; majorCode: string } | null,
  ): Promise<{
    blockedReasonCode: EligibilityBlockedReasonCode | null;
    canEdit: boolean;
    canSubmit: boolean;
  }> {
    const now = Date.now();
    const cycleDoc = await this.evaluationCycleModel.findById(cycle._id).lean().exec();
    const isSupplementEligible = Boolean(
      application &&
      (application.status === 'NEEDS_SUPPLEMENT' ||
        application.requiresCriteriaResubmission === true),
    );
    const cycleOpen = Boolean(
      cycleDoc &&
      cycleDoc.status === 'IN_PROGRESS' &&
      now >= new Date(cycleDoc.applicationStartAt).getTime() &&
      (now < new Date(cycleDoc.applicationEndAt).getTime() || isSupplementEligible),
    );
    if (isAdmissionCycleType(cycle.type)) {
      const hasCurrentClassAssignment = Boolean(await this.findCurrentClassAssignment(user.id));
      const programEligible =
        user.programIds.includes(cycle.programId) ||
        (user.majorCodes || []).includes(program?.majorCode ?? '');
      const facultyConsistent =
        !(user.facultyCodes || []).length ||
        !program?.facultyCode ||
        (user.facultyCodes || []).includes(program?.facultyCode ?? '');
      return resolveApplicationEligibility({
        cycleOpen,
        cycleType: cycle.type,
        facultyConsistent,
        hasApplication: application !== null,
        hasCurrentClassAssignment,
        hasEditableApplication: Boolean(
          application && this.isApplicationEditable(application) && cycleOpen,
        ),
        hasSubmittableApplication: Boolean(
          application && canSubmitApplication(application) && cycleOpen,
        ),
        inRoster: false,
        programEligible,
      });
    }
    const rosterApplication = application
      ? await this.applicationModel
          .findOne({
            enrollmentId: { $ne: null },
            evaluationCycleId: cycle._id,
            studentId: user.id,
          })
          .select({ _id: 1 })
          .lean()
          .exec()
      : null;
    let inRoster = Boolean(rosterApplication);
    if (!inRoster) {
      const activeEnrollment = await this.programEnrollmentModel
        .findOne({
          programId: cycle.programId,
          studentId: user.id,
          status: 'ACTIVE',
        })
        .select({ _id: 1 })
        .lean()
        .exec();
      inRoster = Boolean(activeEnrollment);
    }
    return resolveApplicationEligibility({
      cycleOpen,
      cycleType: cycle.type,
      facultyConsistent: true,
      hasApplication: application !== null,
      hasCurrentClassAssignment: false,
      hasEditableApplication: Boolean(
        application && this.isApplicationEditable(application) && cycleOpen,
      ),
      hasSubmittableApplication: Boolean(
        application && canSubmitApplication(application) && cycleOpen,
      ),
      inRoster,
      programEligible: true,
    });
  }
}
