import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import {
  type FacultyDocument,
  FacultyEntity,
  flattenFacultyMajors,
} from '../../programs/schemas/faculty.schema';
import { type ProgramDocument, ProgramEntity } from '../../programs/schemas/program.schema';
import {
  type ScoringRuleSetDocument,
  ScoringRuleSetEntity,
} from '../../scoring/schemas/scoring-set.schema';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../../scoring/schemas/scoring-set-version.schema';
import { resolveCycleScoringContext } from '../../scoring/services/cycle-snapshot.util';
import type { ActiveCycleResponse, StudentApplicationResponse } from '../achievement.types';
import { assertStudent } from '../lib/achievement-utils';
import {
  type AchievementTypeDocument,
  AchievementTypeEntity,
} from '../schemas/achievement-type.schema';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../schemas/student-achievement.schema';
import { ApplicationLookupService } from './application-lookup.service';
import { ApplicationViewService } from './application-view.service';

/**
 * Truy vấn hồ sơ phía sinh viên: đợt xét tuyển, hồ sơ của tôi và prefill đơn.
 * Được AchievementsService (facade) khởi tạo nội bộ và ủy quyền toàn bộ API
 * đọc hồ sơ sinh viên.
 */
@Injectable()
export class StudentApplicationQueryService {
  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    @InjectModel(AchievementTypeEntity.name)
    private readonly achievementTypeModel: Model<AchievementTypeDocument>,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly applicationLookups: ApplicationLookupService,
    private readonly applicationViews: ApplicationViewService,
  ) {}

  async getAdmissionCycles(user: AuthUser): Promise<ActiveCycleResponse[]> {
    assertStudent(user);
    const userPrograms = user.programIds || [];
    const userMajors = user.majorCodes || [];
    const userFaculties = user.facultyCodes || [];
    const studentCohort = await this.applicationLookups.resolveStudentCohort(user);

    // Điều kiện hiển thị đợt ADMISSION: đúng ngành + khóa. Khoa không phải
    // nhánh OR mở rộng quyền mà chỉ kiểm tra nhất quán sau khi khớp ngành.
    const conditions: any[] = [];
    if (userPrograms.length) {
      conditions.push({ _id: { $in: userPrograms } });
    }
    if (userMajors.length) {
      conditions.push({
        majorCode: { $in: userMajors },
        ...(studentCohort
          ? { entryCohortCode: { $regex: new RegExp(`^${studentCohort}$`, 'i') } }
          : {}),
      });
    }

    const programQuery: any = {};
    if (conditions.length > 0) {
      programQuery.$or = conditions;
    }

    const programs = await this.programModel
      .find(programQuery)
      .select({ _id: 1, name: 1, code: 1, facultyId: 1, facultyCode: 1, majorCode: 1 })
      .lean()
      .exec();
    // Lọc nhất quán khoa/ngành trong bộ nhớ: chỉ giữ chương trình thuộc
    // programIds trực tiếp, hoặc khớp ngành + khoa của user nhất quán với
    // khoa của chương trình.
    const eligiblePrograms = programs.filter(
      (program: any) =>
        userPrograms.includes(String(program._id)) ||
        (userMajors.includes(program.majorCode) &&
          (!userFaculties.length ||
            !program.facultyCode ||
            userFaculties.includes(program.facultyCode))),
    );

    const programIds = eligiblePrograms.map((program) => program._id);
    const now = new Date();
    const cycleQuery: any = {
      applicationEndAt: { $gte: now },
      applicationStartAt: { $lte: now },
      status: 'IN_PROGRESS',
    };
    if (conditions.length > 0) {
      cycleQuery.programId = { $in: programIds };
    }

    const cycles = await this.evaluationCycleModel
      .find(cycleQuery)
      .sort({ applicationEndAt: 1 })
      .exec();
    // Cycles where the student already has an application (roster or previously applied)
    const userApplicationCycleIds = await this.applicationModel
      .find({ studentId: user.id })
      .distinct('evaluationCycleId')
      .exec();
    const listedCycleIds = new Set(cycles.map((cycle) => cycle._id));
    const extraCycleIds = userApplicationCycleIds
      .map((id) => String(id))
      .filter((id) => !listedCycleIds.has(id));
    const supplementApps = extraCycleIds.length
      ? await this.applicationModel
          .find({
            evaluationCycleId: { $in: extraCycleIds },
            studentId: user.id,
            $or: [{ status: 'NEEDS_SUPPLEMENT' }, { requiresCriteriaResubmission: true }],
          })
          .select({ evaluationCycleId: 1 })
          .lean()
          .exec()
      : [];
    const supplementCycleIds = Array.isArray(supplementApps)
      ? supplementApps.map((app: any) => String(app.evaluationCycleId))
      : [];
    const extraCycles = extraCycleIds.length
      ? await this.evaluationCycleModel
          .find({
            _id: { $in: extraCycleIds },
            applicationStartAt: { $lte: now },
            status: 'IN_PROGRESS',
            $or: [
              { applicationEndAt: { $gte: now } },
              ...(supplementCycleIds.length ? [{ _id: { $in: supplementCycleIds } }] : []),
            ],
          })
          .sort({ applicationEndAt: 1 })
          .exec()
      : [];
    const results = await Promise.allSettled(
      [...cycles, ...extraCycles].map((cycle) => this.getAdmissionCycle(user, cycle._id)),
    );
    return results
      .filter((r): r is PromiseFulfilledResult<ActiveCycleResponse> => r.status === 'fulfilled')
      .map((r) => r.value);
  }

  async getAdmissionCycle(user: AuthUser, cycleId: string): Promise<ActiveCycleResponse> {
    assertStudent(user);
    const cycle = await this.applicationLookups.loadCycleForStudent(user, cycleId, {
      allowClosed: true,
    });
    const profile = await this.applicationLookups.getCycleCriteria(cycle);
    if (!profile) {
      throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');
    }

    const resolved = await resolveCycleScoringContext(cycle, {
      ruleSetModel: this.ruleSetModel,
      ruleSetVersionModel: this.ruleSetVersionModel,
    });

    return this.applicationViews.mapActiveCycle(cycle, profile, resolved.ruleSet, resolved.version);
  }

  async getMyApplications(user: AuthUser): Promise<StudentApplicationResponse[]> {
    assertStudent(user);
    const applications = await this.applicationModel
      .find({ studentId: user.id })
      .sort({ evaluationCycleId: 1, attemptNumber: -1 })
      .exec();
    if (!applications.length) {
      return [];
    }
    const cancelledCycleIds = await this.evaluationCycleModel
      .distinct('_id', {
        _id: {
          $in: [...new Set(applications.map((application) => application.evaluationCycleId))],
        },
        endReason: 'CANCELLED',
      })
      .exec();
    const cancelled = new Set(cancelledCycleIds);
    return Promise.all(
      applications
        .filter((application) => !cancelled.has(application.evaluationCycleId))
        .map((application) => this.applicationViews.mapApplication(application, { user })),
    );
  }

  async getMyApplication(user: AuthUser, cycleId: string): Promise<StudentApplicationResponse> {
    assertStudent(user);
    const cycle = await this.applicationLookups.loadCycleForStudent(user, cycleId, {
      allowClosed: true,
      allowSupplement: true,
    });
    const application = await this.applicationLookups.findCurrentApplication(cycle._id, user.id);
    if (!application) {
      const program = await this.programModel.findById(cycle.programId).lean().exec();
      const capability = await this.applicationLookups.resolveStudentCapability(
        user,
        { _id: cycle._id, programId: cycle.programId, status: cycle.status, type: cycle.type },
        null,
        program
          ? {
              facultyCode: (program as any).facultyCode ?? null,
              majorCode: (program as any).majorCode,
            }
          : null,
      );
      return {
        id: null,
        cycleId: cycle._id,
        status: 'DRAFT',
        attemptNumber: 0,
        sourceApplicationId: null,
        canReapply: false,
        hasSubmittedSuccessfully: false,
        submittedAt: null,
        updatedAt: null,
        resubmitCount: 0,
        lastResubmittedAt: null,
        submissionRevision: 0,
        reviewRevision: 0,
        draftRevision: 0,
        canSubmit: false,
        canEdit: capability.canEdit,
        blockedReasonCode: capability.blockedReasonCode,
        selections: [],
        applicationForm: null,
        draft: null,
        paperReceivedAt: null,
        requiresCriteriaResubmission: false,
        submissionMethod: 'ONLINE',
      };
    }
    return this.applicationViews.mapApplication(application, { user });
  }

  async getMyApplicationById(
    user: AuthUser,
    applicationId: string,
  ): Promise<StudentApplicationResponse> {
    assertStudent(user);
    const application = await this.applicationModel
      .findOne({ _id: applicationId, studentId: user.id })
      .exec();
    if (!application) {
      throw new NotFoundException('Không tìm thấy hồ sơ xét tuyển.');
    }
    await this.applicationLookups.loadCycleForStudent(user, application.evaluationCycleId, {
      allowClosed: true,
      allowSupplement: true,
    });
    return this.applicationViews.mapApplication(application, { user });
  }

  async getApplicationFormPrefill(user: AuthUser, cycleId: string) {
    assertStudent(user);
    const cycle = await this.applicationLookups.loadCycleForStudent(user, cycleId, {
      allowClosed: true,
    });
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    if (!program) {
      throw new NotFoundException('Không tìm thấy chương trình.');
    }
    const [faculty, achievements, types, userDoc] = await Promise.all([
      this.facultyModel.findOne({ code: program.facultyCode }).lean().exec(),
      this.studentAchievementModel
        .find({ studentId: user.id })
        .sort({ issuedDate: -1 })
        .lean()
        .exec(),
      this.achievementTypeModel.find().select({ _id: 1, code: 1 }).lean().exec(),
      this.authUserModel
        .findById(user.id)
        .select({ phone: 1, dateOfBirth: 1, studentProfile: 1 })
        .lean()
        .exec(),
    ]);
    let major = flattenFacultyMajors(faculty ? [faculty] : []).find(
      (item) => item.code === program.majorCode,
    );
    if (!major && program.majorCode) {
      const majorFaculty = await this.facultyModel
        .findOne({ 'majors.code': program.majorCode })
        .select({ code: 1, majors: 1 })
        .lean()
        .exec();
      major = flattenFacultyMajors(majorFaculty ? [majorFaculty] : []).find(
        (item) => item.code === program.majorCode,
      );
    }
    const profile = userDoc?.studentProfile ?? null;
    const typeById = new Map(types.map((type) => [type._id, type.code]));
    const byType = (code: string) =>
      achievements.find((achievement) => typeById.get(achievement.achievementTypeId) === code);
    const transcript = byType('ACADEMIC_TRANSCRIPT');
    const conduct = byType('CONDUCT_SCORE');
    const certificate = byType('CERTIFICATE');
    const academicAchievements = achievements
      .filter((achievement) => {
        const code = typeById.get(achievement.achievementTypeId);
        return code === 'RESEARCH_PUBLICATION' || code === 'ACADEMIC_AWARD';
      })
      .map((achievement) => achievement.title)
      .join('; ');
    const field = (value: unknown, source: 'USER' | 'ACHIEVEMENT' | 'PROGRAM' | null) => ({
      value: value ?? null,
      source: value === null || value === undefined || value === '' ? null : source,
    });

    const rawDob = profile?.dateOfBirth ?? userDoc?.dateOfBirth;
    const profileDob = rawDob ? new Date(rawDob).toISOString().slice(0, 10) : null;
    const profilePhone = (profile?.phone as string) || (userDoc?.phone as string) || null;
    const profilePlaceOfBirth = (profile?.placeOfBirth as string) || null;
    const profileClassName = (profile?.className as string) || null;
    const profileSpecialization = (profile?.specialization as string) || null;
    // Hồ sơ `students` là nguồn dự phòng cho định danh sinh viên khi bản ghi
    // `users` chưa đồng bộ (tài khoản import, đăng ký thiếu bước) và cho khóa
    // học khi chương trình chưa gán `entryCohortCode`.
    const profileText = (value: unknown): string | null => {
      const text = typeof value === 'string' ? value.trim() : '';
      return text || null;
    };
    const profileFullName = profileText(profile?.fullName);
    const profileStudentCode = profileText(profile?.studentCode);
    const profileCohort = profileText(profile?.cohort);
    const fullNameValue = profileText(user.name) ?? profileFullName;
    const studentCodeValue = profileText(user.institutionalCode) ?? profileStudentCode;
    const programCohort = profileText(program.entryCohortCode);
    const cohortValue = programCohort ?? profileCohort;

    let studentMajorName = major?.name ?? program.majorCode;
    let studentSpecialization: string | null = profileSpecialization;
    if (!studentSpecialization && studentMajorName === 'Kỹ thuật phần mềm') {
      studentMajorName = 'Công nghệ thông tin';
      studentSpecialization = 'Kỹ thuật phần mềm';
    }

    return {
      academicAchievements: field(academicAchievements || null, 'ACHIEVEMENT'),
      academicResult: field(
        transcript?.attributes?.gradePointAverage?.toString() ?? null,
        'ACHIEVEMENT',
      ),
      className: field(profileClassName, profileClassName ? 'USER' : null),
      cohortCode: field(cohortValue, cohortValue ? (programCohort ? 'PROGRAM' : 'USER') : null),
      conductResult: field(
        conduct
          ? [conduct.attributes?.conductScore, conduct.attributes?.conductClassification]
              .filter((value) => value !== null && value !== undefined && value !== '')
              .join(' - ')
          : null,
        'ACHIEVEMENT',
      ),
      dateOfBirth: field(profileDob, profileDob ? 'USER' : null),
      facultyName: field(faculty?.name ?? program.facultyCode, 'PROGRAM'),
      fullName: field(fullNameValue, fullNameValue ? 'USER' : null),
      languageCertificate: field(
        certificate
          ? [certificate.attributes?.certificateCode, certificate.attributes?.score]
              .filter((value) => value !== null && value !== undefined && value !== '')
              .join(' - ')
          : null,
        'ACHIEVEMENT',
      ),
      majorName: field(studentMajorName, 'PROGRAM'),
      phone: field(profilePhone, profilePhone ? 'USER' : null),
      placeOfBirth: field(profilePlaceOfBirth, profilePlaceOfBirth ? 'USER' : null),
      specialization: field(
        studentSpecialization,
        studentSpecialization ? (profileSpecialization ? 'USER' : 'PROGRAM') : null,
      ),
      studentCode: field(studentCodeValue, studentCodeValue ? 'USER' : null),
    };
  }
}
