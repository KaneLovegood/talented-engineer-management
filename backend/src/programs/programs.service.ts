import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';

import type { AuthUser, RoleCode } from '../auth/auth.types';
import type { CreateProgramDto } from './dto/create-program.dto';
import { ProgramsRepository, type ProgramScopeFilter } from './programs.repository';

const GLOBAL_READ_ROLES = new Set<RoleCode>([
  'SYSTEM_ADMINISTRATOR',
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
]);

@Injectable()
export class ProgramsService {
  constructor(private readonly programsRepository: ProgramsRepository) {}

  async listCriteriaProfiles() {
    const profiles = await this.programsRepository.findActiveCriteriaProfiles();
    return profiles.map((profile) => this.toCriteriaProfileSummary(profile));
  }

  async getCriteriaProfile(criteriaProfileId: string) {
    if (!Types.ObjectId.isValid(criteriaProfileId)) {
      throw new NotFoundException('Không tìm thấy phiên bản bộ tiêu chí.');
    }

    const profile =
      await this.programsRepository.findActiveCriteriaProfileById(criteriaProfileId);

    if (!profile) {
      throw new NotFoundException('Không tìm thấy phiên bản bộ tiêu chí.');
    }

    return {
      ...this.toCriteriaProfileSummary(profile),
      items: (profile.items ?? []).map((item) => ({
        code: item.code,
        condition: item.condition,
        evidence: item.evidence,
        group: item.group,
        name: item.name,
        note: item.note ?? null,
        pointsDescription: item.pointsDescription,
        ruleType: item.ruleType,
        status: item.status,
      })),
      policies: profile.policies ?? [],
      unresolvedQuestions: profile.unresolvedQuestions ?? [],
    };
  }

  async getCreationOptions(user: AuthUser) {
    const isSystemAdministrator = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

    if (!isSystemAdministrator && user.facultyCodes.length === 0) {
      throw new ForbiddenException('Tài khoản chưa được phân công phạm vi khoa.');
    }

    const facultyCodes = isSystemAdministrator ? undefined : user.facultyCodes;
    const [faculties, majors, criteriaProfiles, scoringRuleSetVersions] = await Promise.all([
      this.programsRepository.findActiveFaculties(facultyCodes),
      this.programsRepository.findActiveMajors(facultyCodes),
      this.programsRepository.findActiveCriteriaProfiles(),
      this.programsRepository.findPublishedScoringRuleSetVersionsByOwner(
        isSystemAdministrator ? undefined : user.id,
      ),
    ]);

    return {
      faculties: faculties.map((faculty) => ({
        code: faculty.code,
        name: faculty.name,
      })),
      majors: majors.map((major) => ({
        code: major.code,
        facultyCode: major.facultyCode,
        name: major.name,
      })),
      criteriaProfiles: criteriaProfiles.map((profile) =>
        this.toCriteriaProfileSummary(profile),
      ),
      scoringRuleSetVersions,
    };
  }

  async listPrograms(user: AuthUser) {
    const filter = this.buildScopeFilter(user);
    const programs = await this.programsRepository.findPrograms(filter);

    if (programs.length === 0) {
      return [];
    }

    const [majors, faculties, versions] = await Promise.all([
      this.programsRepository.findActiveMajors(),
      this.programsRepository.findActiveFaculties(),
      this.programsRepository.findProgramVersions(programs.map((program) => program._id)),
    ]);
    const majorNames = new Map(majors.map((major) => [major.code, major.name]));
    const facultyNames = new Map(faculties.map((faculty) => [faculty.code, faculty.name]));
    const versionsById = new Map(versions.map((version) => [version._id.toString(), version]));

    return programs.map((program) => {
      const version = program.currentVersionId
        ? versionsById.get(program.currentVersionId.toString())
        : undefined;

      return {
        code: program.code,
        cohortYear: version?.cohortYear ?? null,
        createdAt: program.createdAt.toISOString(),
        criteriaProfileCount: version?.criteriaProfileIds.length ?? 0,
        description: program.description,
        facultyCode: program.facultyCode,
        facultyName: facultyNames.get(program.facultyCode) ?? program.facultyCode,
        id: program._id.toString(),
        majorCode: program.majorCode,
        majorName: majorNames.get(program.majorCode) ?? program.majorCode,
        name: program.name,
        status: program.status,
        totalKstnYears: version?.totalKstnYears ?? null,
      };
    });
  }

  async createProgram(dto: CreateProgramDto, user: AuthUser) {
    const isSystemAdministrator = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const role = isSystemAdministrator ? 'SYSTEM_ADMINISTRATOR' : (user.roleCodes[0] ?? 'MAJOR_HEAD');

    if (isSystemAdministrator && !dto.adminReason?.trim()) {
      throw new BadRequestException(
        'Quản trị viên hệ thống phải nhập lý do khi tạo chương trình.',
      );
    }

    const major = await this.programsRepository.findActiveMajorInScope(
      dto.majorCode,
      isSystemAdministrator
        ? undefined
        : {
            facultyCodes: user.facultyCodes,
            majorCodes: user.majorCodes,
          },
    );

    if (!major) {
      throw new NotFoundException(
        'Ngành áp dụng không tồn tại hoặc không thuộc phạm vi của bạn.',
      );
    }

    const uniqueCriteriaIds = [...new Set(dto.criteriaProfileIds)];
    if (uniqueCriteriaIds.length !== dto.criteriaProfileIds.length) {
      throw new BadRequestException('Không được chọn trùng phiên bản bộ tiêu chí.');
    }

    const criteriaProfiles =
      await this.programsRepository.findActiveCriteriaProfilesByIds(uniqueCriteriaIds);

    if (criteriaProfiles.length !== uniqueCriteriaIds.length) {
      throw new BadRequestException(
        'Một hoặc nhiều phiên bản bộ tiêu chí không tồn tại hoặc đã ngừng sử dụng.',
      );
    }

    const uniqueScoringRuleSetVersionIds = [
      ...new Set(dto.scoringRuleSetVersionIds ?? []),
    ];
    if (uniqueScoringRuleSetVersionIds.length !== (dto.scoringRuleSetVersionIds ?? []).length) {
      throw new BadRequestException('Không được chọn trùng phiên bản bộ tiêu chí đánh giá.');
    }
    const availableScoringRuleSetVersions =
      await this.programsRepository.findPublishedScoringRuleSetVersionsByOwner(
        isSystemAdministrator ? undefined : user.id,
      );
    const availableScoringRuleSetVersionIds = new Set(
      availableScoringRuleSetVersions.map((version) => version.id),
    );
    if (uniqueScoringRuleSetVersionIds.some((id) => !availableScoringRuleSetVersionIds.has(id))) {
      throw new BadRequestException(
        'Một hoặc nhiều phiên bản bộ tiêu chí đánh giá không tồn tại, chưa công bố hoặc không thuộc phạm vi của bạn.',
      );
    }

    try {
      const { program, version } = await this.programsRepository.createProgram({
        actorRole: role,
        actorUserId: user.id,
        adminReason: dto.adminReason,
        cohortYear: dto.cohortYear,
        code: dto.code,
        criteriaProfileIds: uniqueCriteriaIds,
        description: dto.description,
        facultyCode: major.facultyCode,
        majorCode: major.code,
        name: dto.name,
        scoringRuleSetVersionIds: uniqueScoringRuleSetVersionIds,
        totalKstnYears: dto.totalKstnYears,
      });

      return {
        code: program.code,
        id: program._id.toString(),
        name: program.name,
        status: program.status,
        version: {
          cohortYear: version.cohortYear,
          criteriaProfileIds: version.criteriaProfileIds.map((id) => id.toString()),
          id: version._id.toString(),
          scoringRuleSetVersionIds: version.scoringRuleSetVersionIds ?? [],
          totalKstnYears: version.totalKstnYears,
          versionCode: version.versionCode,
        },
        warnings: criteriaProfiles
          .filter((profile) => profile.validationStatus === 'BLOCKED')
          .map(
            (profile) =>
              `${profile.title} ${profile.versionCode} còn nội dung nghiệp vụ cần xác nhận.`,
          ),
      };
    } catch (error) {
      if (this.isDuplicateKeyError(error)) {
        throw new ConflictException('Mã chương trình đã tồn tại.');
      }

      throw error;
    }
  }

  private buildScopeFilter(user: AuthUser): ProgramScopeFilter {
    const roles = user.roleCodes;

    if (roles.some((r) => GLOBAL_READ_ROLES.has(r))) {
      return {};
    }

    if (roles.some((r) => r === 'FACULTY_ADMINISTRATOR' || r === 'FACULTY_LEADERSHIP_REPRESENTATIVE')) {
      return { facultyCode: { $in: user.facultyCodes.length ? user.facultyCodes : ['__NONE__'] } };
    }

    if (roles.includes('MAJOR_HEAD')) {
      return { majorCode: { $in: user.majorCodes.length ? user.majorCodes : ['__NONE__'] } };
    }

    if (roles.includes('KSTN_PROGRAM_COORDINATOR')) {
      return { code: { $in: user.programCodes.length ? user.programCodes : ['__NONE__'] } };
    }

    return { status: 'ACTIVE' };
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === 11000
    );
  }

  private toCriteriaProfileSummary(profile: {
    _id: Types.ObjectId;
    code: string;
    criterionCount: number;
    summary: string;
    title: string;
    universityYear: number;
    unresolvedQuestions: string[];
    validationStatus: 'VALID' | 'BLOCKED';
    versionCode: string;
  }) {
    return {
      code: profile.code,
      criterionCount: profile.criterionCount,
      id: profile._id.toString(),
      summary: profile.summary,
      title: profile.title,
      universityYear: profile.universityYear,
      unresolvedQuestionCount: profile.unresolvedQuestions?.length ?? 0,
      validationStatus: profile.validationStatus,
      versionCode: profile.versionCode,
    };
  }
}
