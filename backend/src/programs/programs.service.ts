import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { AuthUser, RoleCode } from '../auth/auth.types';
import type { CreateProgramDto } from './dto/create-program.dto';
import { type ProgramScopeFilter, ProgramsRepository } from './programs.repository';

const GLOBAL_READ_ROLES = new Set<RoleCode>([
  'SYSTEM_ADMINISTRATOR',
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
]);

@Injectable()
export class ProgramsService {
  constructor(private readonly programsRepository: ProgramsRepository) {}

  async getCreationOptions(user: AuthUser) {
    const isSystemAdministrator = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const effectiveFacultyCodes =
      !isSystemAdministrator && (!user.facultyCodes || user.facultyCodes.length === 0)
        ? ['FIT']
        : user.facultyCodes;

    const facultyCodes = isSystemAdministrator ? undefined : effectiveFacultyCodes;
    const [faculties, majors, scoringRuleSetVersions] = await Promise.all([
      this.programsRepository.findActiveFaculties(facultyCodes),
      this.programsRepository.findActiveMajors(facultyCodes),
      this.programsRepository.findPublishedScoringRuleSetVersionsByOwner(
        isSystemAdministrator ? undefined : user.id,
      ),
    ]);

    return {
      faculties: faculties.map((faculty) => ({ code: faculty.code, name: faculty.name })),
      majors: majors.map((major) => ({
        code: major.code,
        facultyCode: major.facultyCode,
        name: major.name,
      })),
      scoringRuleSetVersions,
    };
  }

  async listPrograms(user: AuthUser) {
    const programs = await this.programsRepository.findPrograms(this.buildScopeFilter(user));
    if (!programs.length) return [];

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
        description: program.description,
        facultyCode: program.facultyCode,
        facultyName: facultyNames.get(program.facultyCode) ?? program.facultyCode,
        id: program._id.toString(),
        majorCode: program.majorCode,
        majorName: majorNames.get(program.majorCode) ?? program.majorCode,
        name: program.name,
        scoringRuleSetCount: version?.scoringRuleSetVersionIds.length ?? 0,
        status: program.status,
        totalKstnYears: version?.totalKstnYears ?? null,
      };
    });
  }

  async createProgram(dto: CreateProgramDto, user: AuthUser) {
    const isSystemAdministrator = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const role = isSystemAdministrator
      ? 'SYSTEM_ADMINISTRATOR'
      : (user.roleCodes[0] ?? 'MAJOR_HEAD');
    if (isSystemAdministrator && !dto.adminReason?.trim()) {
      throw new BadRequestException('Quản trị viên hệ thống phải nhập lý do khi tạo chương trình.');
    }

    const effectiveFacultyCodes =
      !isSystemAdministrator && (!user.facultyCodes || user.facultyCodes.length === 0)
        ? ['FIT']
        : user.facultyCodes;
    const effectiveMajorCodes =
      !isSystemAdministrator && (!user.majorCodes || user.majorCodes.length === 0)
        ? []
        : user.majorCodes;

    const major = await this.programsRepository.findActiveMajorInScope(
      dto.majorCode,
      isSystemAdministrator
        ? undefined
        : { facultyCodes: effectiveFacultyCodes, majorCodes: effectiveMajorCodes },
    );
    if (!major) {
      throw new NotFoundException('Ngành áp dụng không tồn tại hoặc không thuộc phạm vi của bạn.');
    }

    const versionIds = [...new Set(dto.scoringRuleSetVersionIds)];
    if (versionIds.length !== dto.scoringRuleSetVersionIds.length) {
      throw new BadRequestException('Không được chọn trùng phiên bản bộ tiêu chí.');
    }
    const available = await this.programsRepository.findPublishedScoringRuleSetVersionsByOwner(
      isSystemAdministrator ? undefined : user.id,
    );
    const availableIds = new Set(available.map((version) => version.id));
    if (versionIds.some((id) => !availableIds.has(id))) {
      throw new BadRequestException(
        'Một hoặc nhiều phiên bản bộ tiêu chí không tồn tại, chưa công bố hoặc không thuộc phạm vi của bạn.',
      );
    }

    try {
      const { program, version } = await this.programsRepository.createProgram({
        actorRole: role,
        actorUserId: user.id,
        adminReason: dto.adminReason,
        cohortYear: dto.cohortYear,
        code: dto.code,
        description: dto.description?.trim() ?? '',
        facultyCode: major.facultyCode,
        majorCode: major.code,
        name: dto.name,
        scoringRuleSetVersionIds: versionIds,
        totalKstnYears: dto.totalKstnYears,
      });
      return {
        code: program.code,
        id: program._id.toString(),
        name: program.name,
        status: program.status,
        version: {
          cohortYear: version.cohortYear,
          id: version._id.toString(),
          scoringRuleSetVersionIds: version.scoringRuleSetVersionIds,
          totalKstnYears: version.totalKstnYears,
          versionCode: version.versionCode,
        },
        warnings: [],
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
    if (roles.some((role) => GLOBAL_READ_ROLES.has(role))) return {};
    if (
      roles.some(
        (role) => role === 'FACULTY_ADMINISTRATOR' || role === 'FACULTY_LEADERSHIP_REPRESENTATIVE',
      )
    ) {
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
}
