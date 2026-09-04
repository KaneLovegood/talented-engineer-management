import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { AchievementsService } from '../achievements/achievements.service';
import type { AuthUser, RoleCode } from '../auth/auth.types';
import type { CreateProgramDto } from './dto/create-program.dto';
import { parseEntryCohortCode } from './program-cohort';
import { type ProgramScopeFilter, ProgramsRepository } from './programs.repository';
import type { ProgramStatus } from './schemas/program.schema';

const GLOBAL_READ_ROLES = new Set<RoleCode>([
  'SYSTEM_ADMINISTRATOR',
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
]);

function getClassCodePrefix(majorName: string): string {
  const abbreviation = majorName
    .replace(/[Đđ]/g, (letter) => (letter === 'Đ' ? 'D' : 'd'))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

  if (!abbreviation) {
    throw new BadRequestException('Tên ngành không thể dùng để tạo mã lớp.');
  }
  return `DH${abbreviation}`;
}

@Injectable()
export class ProgramsService {
  constructor(
    private readonly programsRepository: ProgramsRepository,
    private readonly achievementsService: AchievementsService,
  ) {}

  async getCreationOptions(user: AuthUser) {
    const isSystemAdministrator = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const effectiveFacultyCodes =
      !isSystemAdministrator && (!user.facultyCodes || user.facultyCodes.length === 0)
        ? ['FIT']
        : user.facultyCodes;

    const facultyCodes = isSystemAdministrator ? undefined : effectiveFacultyCodes;
    const [faculties, majors, scoringRuleSetVersions, existingPrograms] = await Promise.all([
      this.programsRepository.findActiveFaculties(facultyCodes),
      this.programsRepository.findActiveMajors(facultyCodes),
      this.programsRepository.findPublishedScoringRuleSetVersionsByOwner(
        isSystemAdministrator ? undefined : user.id,
      ),
      this.programsRepository.findPrograms({}),
    ]);

    return {
      existingCodes: existingPrograms.map((program) => program.code),
      faculties: faculties.map((faculty) => ({ code: faculty.code, name: faculty.name })),
      majors: majors.map((major) => ({
        classCodePrefix: getClassCodePrefix(major.name),
        code: major.code,
        facultyCode: major.facultyCode,
        name: major.name,
      })),
      scoringRuleSetVersions,
    };
  }

  async listPrograms(user: AuthUser) {
    const programs = await this.programsRepository.findPrograms(this.buildScopeFilter(user));
    if (!programs.length) {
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
        createdAt: program.createdAt.toISOString(),
        description: program.description,
        entryCohortCode: program.entryCohortCode,
        entryYear: program.entryYear,
        facultyCode: program.facultyCode,
        facultyName: facultyNames.get(program.facultyCode) ?? program.facultyCode,
        id: program._id.toString(),
        majorCode: program.majorCode,
        majorName: majorNames.get(program.majorCode) ?? program.majorCode,
        name: program.name,
        scoringRuleSetCount: version?.scoringRuleSetVersionIds.length ?? 0,
        status: program.status,
        studentsPerClass: program.studentsPerClass,
        totalKstnYears: version?.totalKstnYears ?? null,
      };
    });
  }

  async createProgram(dto: CreateProgramDto, user: AuthUser) {
    const isSystemAdministrator = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const role = isSystemAdministrator
      ? 'SYSTEM_ADMINISTRATOR'
      : (user.roleCodes[0] ?? 'MAJOR_HEAD');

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

    let cohortIdentity: ReturnType<typeof parseEntryCohortCode>;
    try {
      cohortIdentity = parseEntryCohortCode(dto.entryCohortCode);
    } catch {
      throw new BadRequestException('Khóa tuyển sinh không hợp lệ.');
    }
    const { entryCohortCode, entryYear } = cohortIdentity;
    const initialClasses = dto.classes.map(({ code }) => ({ code, name: `Lớp ${code}` }));

    try {
      const { program, version } = await this.programsRepository.createProgram({
        actorRole: role,
        actorUserId: user.id,
        adminReason: dto.adminReason,
        code: dto.code,
        description: dto.description?.trim() ?? '',
        entryCohortCode,
        entryYear,
        facultyCode: major.facultyCode,
        initialClasses,
        majorCode: major.code,
        name: dto.name,
        scoringRuleSetVersionIds: versionIds,
        studentsPerClass: dto.studentsPerClass,
        totalKstnYears: dto.totalKstnYears,
      });
      return {
        code: program.code,
        entryCohortCode: program.entryCohortCode,
        entryYear: program.entryYear,
        id: program._id.toString(),
        name: program.name,
        status: program.status,
        version: {
          id: version._id.toString(),
          scoringRuleSetVersionIds: version.scoringRuleSetVersionIds,
          totalKstnYears: version.totalKstnYears,
          versionCode: version.versionCode,
        },
        warnings: [],
      };
    } catch (error) {
      if (this.isDuplicateKeyError(error)) {
        const keyPattern = (error as { keyPattern?: Record<string, unknown> }).keyPattern;
        if (keyPattern?.majorCode === 1 && keyPattern.entryCohortCode === 1) {
          throw new ConflictException('Chương trình của ngành và khóa tuyển sinh này đã tồn tại.');
        }
        throw new ConflictException('Mã chương trình đã tồn tại.');
      }
      throw error;
    }
  }

  async updateStatus(id: string, status: ProgramStatus, user: AuthUser) {
    const program = await this.programsRepository.findProgramById(id);
    if (!program) {
      throw new NotFoundException('Chương trình không tồn tại.');
    }

    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead =
      user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode);
    const isCoordinator =
      user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR') && user.programIds.includes(program._id);

    if (!isSystemAdmin && !isMajorHead && !isCoordinator) {
      throw new ForbiddenException('Bạn không có quyền thay đổi trạng thái chương trình này.');
    }

    const updated = await this.programsRepository.updateProgramStatus(id, status);
    return {
      code: updated!.code,
      id: updated!._id.toString(),
      name: updated!.name,
      status: updated!.status,
    };
  }

  async updateClassCapacity(id: string, studentsPerClass: number, user: AuthUser) {
    const program = await this.programsRepository.findProgramById(id);
    if (!program) {
      throw new NotFoundException('Program not found.');
    }
    const isMajorHead =
      user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode);
    const isCoordinator =
      user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR') && user.programIds.includes(program._id);
    if (!isMajorHead && !isCoordinator) {
      throw new ForbiddenException('You cannot update this Program capacity.');
    }

    const largestClassSize = await this.programsRepository.findLargestClassSize(id);
    if (studentsPerClass < largestClassSize) {
      throw new ConflictException({
        code: 'PROGRAM_CLASS_CAPACITY_BELOW_ENROLLMENT',
        largestClassSize,
      });
    }
    const updated = await this.programsRepository.updateClassCapacity(id, studentsPerClass, user);
    return { id: updated!._id.toString(), studentsPerClass: updated!.studentsPerClass };
  }

  async deleteProgram(id: string, user: AuthUser, adminReason?: string) {
    const program = await this.programsRepository.findProgramById(id);
    if (!program) {
      throw new NotFoundException('Chương trình không tồn tại.');
    }

    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead =
      user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode);

    if (!isSystemAdmin && !isMajorHead) {
      throw new ForbiddenException('Bạn không có quyền xóa chương trình này.');
    }

    if (isSystemAdmin && !adminReason?.trim()) {
      throw new ForbiddenException('Quản trị viên hệ thống phải nhập lý do thực hiện.');
    }

    const paperFormFileIds = await this.programsRepository.deleteProgram(
      program._id,
      user,
      adminReason,
    );
    await this.achievementsService.removeUnreferencedFiles(paperFormFileIds);
    return { message: 'Đã xóa chương trình thành công.' };
  }

  buildScopeFilter(user: AuthUser): ProgramScopeFilter {
    const roles = user.roleCodes;
    if (roles.some((role) => GLOBAL_READ_ROLES.has(role))) {
      return {};
    }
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
      return { _id: { $in: user.programIds.length ? user.programIds : ['__NONE__'] } };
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
