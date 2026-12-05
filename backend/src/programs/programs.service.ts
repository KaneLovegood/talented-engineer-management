import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';

import { AchievementFileStorageService } from '../achievements/services/achievement-file-storage.service';
import type { AuthUser, RoleCode } from '../auth/auth.types';
import type { CreateProgramDto } from './dto/create-program.dto';
import type { DeleteProgramDto } from './dto/delete-program.dto';
import type { ListProgramsQueryDto } from './dto/list-programs-query.dto';
import type { UpdateProgramDto } from './dto/update-program.dto';
import { parseEntryCohortCode } from './program-cohort';
import { ProgramDeletionService } from './program-deletion.service';
import {
  getPendingActionStatusesForUser,
  type PendingAcademicAffairsAction,
  ProgramPendingActionsService,
} from './program-pending-actions.service';
import { type ProgramScopeFilter, ProgramsRepository } from './programs.repository';
import type { ProgramDocument, ProgramStatus } from './schemas/program.schema';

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
    private readonly fileStorage: AchievementFileStorageService,
    private readonly deletionService: ProgramDeletionService,
    @Optional() private readonly pendingActionsService?: ProgramPendingActionsService,
  ) {}

  async getCreationOptions(user: AuthUser) {
    const hasGlobalReadScope = user.roleCodes.some((role) => GLOBAL_READ_ROLES.has(role));
    const effectiveFacultyCodes =
      !hasGlobalReadScope && (!user.facultyCodes || user.facultyCodes.length === 0)
        ? ['FIT']
        : user.facultyCodes;

    const facultyCodes = hasGlobalReadScope ? undefined : effectiveFacultyCodes;
    const [faculties, majors, existingPrograms] = await Promise.all([
      this.programsRepository.findActiveFaculties(facultyCodes),
      this.programsRepository.findActiveMajors(facultyCodes),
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
    };
  }

  private async enrichProgramSummaries(
    programs: ProgramDocument[],
    pendingActionMap?: Map<string, PendingAcademicAffairsAction>,
  ) {
    if (!programs.length) {
      return [];
    }

    const [majors, faculties, classCapacities] = await Promise.all([
      this.programsRepository.findActiveMajors(),
      this.programsRepository.findActiveFaculties(),
      this.programsRepository.findClassCapacitiesByProgramIds(
        programs.map((program) => program._id.toString()),
      ),
    ]);
    const majorNames = new Map(majors.map((major) => [major.code, major.name]));
    const facultyNames = new Map(faculties.map((faculty) => [faculty.code, faculty.name]));
    const classCapacitiesByProgramId = new Map(
      classCapacities.map((item) => [item._id.toString(), item.capacities]),
    );

    return programs.map((program) => {
      const programId = program._id.toString();
      const totalClassCapacity = (classCapacitiesByProgramId.get(programId) ?? []).reduce<number>(
        (total, capacity) => total + (capacity ?? 0),
        0,
      );
      const pendingAction = pendingActionMap?.get(programId);
      const firstEmbeddedClassId = program.classes?.[0]?._id
        ? String(program.classes[0]._id)
        : null;
      return {
        code: program.code,
        createdAt: program.createdAt.toISOString(),
        description: program.description,
        entryCohortCode: program.entryCohortCode,
        entryYear: program.entryYear,
        facultyCode: program.facultyCode,
        facultyName: facultyNames.get(program.facultyCode) ?? program.facultyCode,
        id: programId,
        majorCode: program.majorCode,
        majorName: majorNames.get(program.majorCode) ?? program.majorCode,
        name: program.name,
        ...(pendingActionMap
          ? {
              pendingAcademicAffairsAction: pendingAction
                ? {
                    ...pendingAction,
                    primaryClassId: pendingAction.primaryClassId ?? firstEmbeddedClassId,
                  }
                : null,
            }
          : {}),
        status: program.status,
        talentedEngineerYear: program.talentedEngineerYear,
        totalClassCapacity,
      };
    });
  }

  private combineFilter(
    baseFilter: Record<string, unknown>,
    extraCondition: Record<string, unknown>,
  ): Record<string, unknown> {
    return Object.keys(baseFilter).length > 0
      ? { $and: [baseFilter, extraCondition] }
      : extraCondition;
  }

  async listPrograms(user: AuthUser, query: ListProgramsQueryDto = {}) {
    const scopeFilter: Record<string, unknown> = this.buildScopeFilter(user);
    const requestedFilter: Record<string, unknown> = {};

    if (query.facultyCode && query.facultyCode !== 'ALL') {
      requestedFilter.facultyCode = query.facultyCode.trim().toUpperCase();
    }
    if (query.majorCode && query.majorCode !== 'ALL') {
      requestedFilter.majorCode = query.majorCode.trim().toUpperCase();
    }
    if (query.status && query.status !== 'ALL') {
      requestedFilter.status = query.status;
    }
    const cohortFilter = query.entryCohortCode ?? query.cohort;
    if (cohortFilter && cohortFilter !== 'ALL') {
      const cohort = cohortFilter.trim().toUpperCase();
      requestedFilter.entryCohortCode = { $regex: new RegExp(`^${cohort}$`, 'i') };
    }
    const yearFilter = query.entryYear ?? query.year;
    if (yearFilter && yearFilter !== 'ALL') {
      const yr = Number(yearFilter);
      if (!Number.isNaN(yr)) {
        requestedFilter.entryYear = yr;
      }
    }
    if (query.q?.trim()) {
      const qRegex = new RegExp(query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      requestedFilter.$or = [
        { name: qRegex },
        { code: qRegex },
        { majorCode: qRegex },
        { facultyCode: qRegex },
        { entryCohortCode: qRegex },
      ];
    }

    const hasScopeFilter = Object.keys(scopeFilter).length > 0;
    const hasRequestedFilter = Object.keys(requestedFilter).length > 0;
    const filter: Record<string, unknown> =
      hasScopeFilter && hasRequestedFilter
        ? { $and: [scopeFilter, requestedFilter] }
        : hasScopeFilter
          ? scopeFilter
          : requestedFilter;

    const pendingStatuses = this.pendingActionsService ? getPendingActionStatusesForUser(user) : [];
    const prioritizePendingActions = pendingStatuses.length > 0;
    const pendingActionMap = prioritizePendingActions
      ? await this.pendingActionsService!.findPendingActionsByProgramId(pendingStatuses)
      : undefined;
    const pendingProgramIds = pendingActionMap ? Array.from(pendingActionMap.keys()) : [];

    const isPaginated = query.page !== undefined;
    if (isPaginated) {
      const page = Math.max(1, query.page ?? 1);
      const limit = Math.max(1, query.limit ?? 20);
      const skip = (page - 1) * limit;

      if (pendingActionMap && pendingProgramIds.length > 0) {
        const pendingFilter = this.combineFilter(filter, { _id: { $in: pendingProgramIds } });
        const nonPendingFilter = this.combineFilter(filter, { _id: { $nin: pendingProgramIds } });
        const [pendingTotal, total] = await Promise.all([
          this.programsRepository.countPrograms(pendingFilter),
          this.programsRepository.countPrograms(filter),
        ]);
        const pendingTake = Math.min(limit, Math.max(0, pendingTotal - skip));
        const nonPendingSkip = Math.max(0, skip - pendingTotal);
        const nonPendingTake = limit - pendingTake;

        const [pendingPrograms, nonPendingPrograms] = await Promise.all([
          pendingTake > 0
            ? this.programsRepository.findProgramsWithPagination(pendingFilter, skip, pendingTake)
            : Promise.resolve([]),
          nonPendingTake > 0
            ? this.programsRepository.findProgramsWithPagination(
                nonPendingFilter,
                nonPendingSkip,
                nonPendingTake,
              )
            : Promise.resolve([]),
        ]);

        const items = await this.enrichProgramSummaries(
          [...pendingPrograms, ...nonPendingPrograms],
          pendingActionMap,
        );
        const totalPages = Math.ceil(total / limit);
        return {
          items,
          pagination: {
            hasPreviousPage: page > 1,
            hasNextPage: page < totalPages,
            limit,
            page,
            total,
            totalPages,
          },
          pendingActionCount: pendingTotal,
        };
      }

      const [programs, total] = await Promise.all([
        this.programsRepository.findProgramsWithPagination(filter, skip, limit),
        this.programsRepository.countPrograms(filter),
      ]);
      const items = await this.enrichProgramSummaries(programs, pendingActionMap);
      const totalPages = Math.ceil(total / limit);
      return {
        items,
        pagination: {
          hasPreviousPage: page > 1,
          hasNextPage: page < totalPages,
          limit,
          page,
          total,
          totalPages,
        },
        ...(prioritizePendingActions ? { pendingActionCount: 0 } : {}),
      };
    }

    const programs = await this.programsRepository.findPrograms(filter);
    const orderedPrograms =
      pendingActionMap && pendingProgramIds.length > 0
        ? [
            ...programs.filter((program) => pendingActionMap.has(program._id.toString())),
            ...programs.filter((program) => !pendingActionMap.has(program._id.toString())),
          ]
        : programs;
    return this.enrichProgramSummaries(orderedPrograms, pendingActionMap);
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

    let cohortIdentity: ReturnType<typeof parseEntryCohortCode>;
    try {
      cohortIdentity = parseEntryCohortCode(dto.entryCohortCode);
    } catch {
      throw new BadRequestException('Khóa tuyển sinh không hợp lệ.');
    }
    const { entryCohortCode, entryYear } = cohortIdentity;
    const initialClasses = dto.classes.map(({ capacity, code }) => ({
      capacity,
      code,
      name: `Lớp ${code}`,
    }));

    try {
      const { program } = await this.programsRepository.createProgram({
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
        status: dto.status ?? 'ACTIVE',
      });
      return {
        code: program.code,
        entryCohortCode: program.entryCohortCode,
        entryYear: program.entryYear,
        id: program._id.toString(),
        name: program.name,
        status: program.status,
        talentedEngineerYear: program.talentedEngineerYear,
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

  private isCoordinatorForProgram(
    user: AuthUser,
    program: { _id: string; majorCode: string },
  ): boolean {
    if (!user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) {
      return false;
    }
    if (user.programIds.includes(program._id)) {
      return true;
    }
    return user.programIds.length === 0 && user.majorCodes.includes(program.majorCode);
  }

  async updateStatus(id: string, status: ProgramStatus, user: AuthUser) {
    const program = await this.programsRepository.findProgramById(id);
    if (!program) {
      throw new NotFoundException('Chương trình không tồn tại.');
    }
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead =
      user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode);
    const isCoordinator = this.isCoordinatorForProgram(user, program);

    if (!isSystemAdmin && !isMajorHead && !isCoordinator) {
      throw new ForbiddenException('Bạn không có quyền thay đổi trạng thái chương trình này.');
    }

    const updated = await this.programsRepository.updateProgramStatus(
      id,
      status,
      program.status,
      user,
    );
    if (!updated) {
      throw new ConflictException('Trạng thái chương trình đã thay đổi. Vui lòng tải lại.');
    }
    return {
      code: updated.code,
      id: updated._id.toString(),
      name: updated.name,
      status: updated.status,
    };
  }

  async updateProgramDetails(id: string, dto: UpdateProgramDto, user: AuthUser) {
    const program = await this.programsRepository.findProgramById(id);
    if (!program) {
      throw new NotFoundException('Chương trình không tồn tại.');
    }
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead =
      user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode);
    const isCoordinator = this.isCoordinatorForProgram(user, program);
    if (!isSystemAdmin && !isMajorHead && !isCoordinator) {
      throw new ForbiddenException('Bạn không có quyền cập nhật chương trình này.');
    }

    const isChangingFaculty =
      dto.facultyCode !== undefined && dto.facultyCode !== program.facultyCode;
    const isChangingMajor = dto.majorCode !== undefined && dto.majorCode !== program.majorCode;

    const hasEnrolledStudents = Boolean(await this.programsRepository.countEnrolledStudents?.(id));

    if (
      hasEnrolledStudents &&
      ((dto.code !== undefined && dto.code !== program.code) ||
        (dto.entryCohortCode !== undefined && dto.entryCohortCode !== program.entryCohortCode) ||
        isChangingFaculty ||
        isChangingMajor)
    ) {
      throw new BadRequestException(
        'Không thể thay đổi mã chương trình, khóa áp dụng, khoa hoặc ngành khi chương trình đã có sinh viên vào lớp.',
      );
    }

    if (!isSystemAdmin && (isChangingFaculty || isChangingMajor)) {
      throw new ForbiddenException(
        'Chỉ Quản trị hệ thống (Admin) mới có quyền thay đổi Khoa hoặc Ngành của chương trình.',
      );
    }

    let newFacultyCode: string | undefined;
    let newMajorCode: string | undefined;

    if (isSystemAdmin) {
      if (dto.majorCode) {
        const major = await this.programsRepository.findActiveMajorInScope(dto.majorCode);
        if (!major) {
          throw new NotFoundException('Ngành áp dụng không tồn tại.');
        }
        if (dto.facultyCode && major.facultyCode !== dto.facultyCode) {
          throw new BadRequestException('Ngành áp dụng không thuộc khoa đã chọn.');
        }
        newMajorCode = major.code;
        newFacultyCode = major.facultyCode;
      } else if (dto.facultyCode) {
        const major = await this.programsRepository.findActiveMajorInScope(program.majorCode);
        if (!major) {
          throw new NotFoundException('Ngành áp dụng không tồn tại.');
        }
        if (major.facultyCode !== dto.facultyCode) {
          throw new BadRequestException('Ngành áp dụng không thuộc khoa đã chọn.');
        }
        newFacultyCode = major.facultyCode;
      }
    }

    let newEntryCohortCode: string | undefined;
    let newEntryYear: number | undefined;

    if (dto.entryCohortCode !== undefined && dto.entryCohortCode !== program.entryCohortCode) {
      try {
        const cohortIdentity = parseEntryCohortCode(dto.entryCohortCode);
        newEntryCohortCode = cohortIdentity.entryCohortCode;
        newEntryYear = cohortIdentity.entryYear;
      } catch {
        throw new BadRequestException('Khóa tuyển sinh không hợp lệ.');
      }
    }

    try {
      const updated = await this.programsRepository.updateProgramDetails(
        id,
        {
          ...(dto.code === undefined ? {} : { code: dto.code }),
          ...(dto.description === undefined ? {} : { description: dto.description }),
          ...(dto.name === undefined ? {} : { name: dto.name }),
          ...(newFacultyCode === undefined ? {} : { facultyCode: newFacultyCode }),
          ...(newMajorCode === undefined ? {} : { majorCode: newMajorCode }),
          ...(newEntryCohortCode === undefined ? {} : { entryCohortCode: newEntryCohortCode }),
          ...(newEntryYear === undefined ? {} : { entryYear: newEntryYear }),
          ...(dto.talentedEngineerYear === undefined
            ? {}
            : { talentedEngineerYear: dto.talentedEngineerYear }),
        },
        user,
      );
      if (!updated) {
        throw new NotFoundException('Chương trình không tồn tại.');
      }
      return {
        code: updated.code,
        description: updated.description,
        entryCohortCode: updated.entryCohortCode,
        entryYear: updated.entryYear,
        id: updated._id.toString(),
        name: updated.name,
        talentedEngineerYear: updated.talentedEngineerYear,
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

  async incrementTalentedEngineerYear(id: string, user: AuthUser) {
    const program = await this.programsRepository.findProgramById(id);
    if (!program) {
      throw new NotFoundException('Không tìm thấy chương trình.');
    }
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead =
      user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode);
    const isCoordinator = this.isCoordinatorForProgram(user, program);
    if (!isSystemAdmin && !isMajorHead && !isCoordinator) {
      throw new NotFoundException('Không tìm thấy chương trình trong phạm vi quản lý.');
    }
    const updated = await this.programsRepository.incrementTalentedEngineerYear(id, user);
    if (!updated) {
      throw new NotFoundException('Không tìm thấy chương trình.');
    }
    return { id: updated._id.toString(), talentedEngineerYear: updated.talentedEngineerYear };
  }

  async updateTalentedEngineerYear(id: string, talentedEngineerYear: number, user: AuthUser) {
    if (!Number.isInteger(talentedEngineerYear) || talentedEngineerYear < 1) {
      throw new BadRequestException('Năm Kỹ sư tài năng phải là số nguyên dương.');
    }
    const program = await this.programsRepository.findProgramById(id);
    if (!program) {
      throw new NotFoundException('Không tìm thấy chương trình.');
    }
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead =
      user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode);
    const isCoordinator = this.isCoordinatorForProgram(user, program);
    if (!isSystemAdmin && !isMajorHead && !isCoordinator) {
      throw new NotFoundException('Không tìm thấy chương trình trong phạm vi quản lý.');
    }
    const updated = await this.programsRepository.setTalentedEngineerYear(
      id,
      talentedEngineerYear,
      user,
    );
    if (!updated) {
      throw new NotFoundException('Không tìm thấy chương trình.');
    }
    return { id: updated._id.toString(), talentedEngineerYear: updated.talentedEngineerYear };
  }

  async getDeletionImpact(id: string, user: AuthUser) {
    const program = await this.programsRepository.findProgramById(id);
    if (
      !program ||
      !(
        user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
        (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode))
      )
    ) {
      throw new NotFoundException('Không tìm thấy chương trình trong phạm vi quản lý.');
    }
    return this.deletionService.getDeletionImpact(program);
  }

  async deleteProgram(id: string, user: AuthUser, dto: DeleteProgramDto) {
    const program = await this.programsRepository.findProgramById(id);
    if (!program) {
      throw new NotFoundException('Chương trình không tồn tại.');
    }
    if (program.status === 'ACTIVE') {
      throw new ConflictException('Hãy ngừng hoạt động chương trình trước khi xóa.');
    }
    if (program.status === 'DRAFT') {
      const impact = await this.deletionService.getDeletionImpact(program);
      if (
        impact.cycleCounts.total ||
        impact.applicationCount ||
        impact.enrollmentCount ||
        impact.progressionHistoryCount
      ) {
        throw new ConflictException({ code: 'PROGRAM_DELETE_BLOCKED', ...impact });
      }
    }

    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead =
      user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode);

    if (!isSystemAdmin && !isMajorHead) {
      throw new ForbiddenException('Bạn không có quyền xóa chương trình này.');
    }

    if (isSystemAdmin && !dto.adminReason?.trim()) {
      throw new ForbiddenException('Quản trị viên hệ thống phải nhập lý do thực hiện.');
    }
    if (!(await this.programsRepository.passwordMatches(user.id, dto.password))) {
      throw new UnauthorizedException({ code: 'INVALID_CONFIRMATION_PASSWORD' });
    }

    const paperFormFileIds = await this.deletionService.deleteProgram(
      program._id,
      user,
      dto.adminReason,
    );
    await this.fileStorage.removeUnreferencedFiles(paperFormFileIds);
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
      const orConditions: Array<Record<string, unknown>> = [];
      if (user.majorCodes?.length) {
        orConditions.push({ majorCode: { $in: user.majorCodes } });
      }
      if (user.programIds?.length) {
        orConditions.push({ _id: { $in: user.programIds } });
      }
      if (orConditions.length === 1) {
        return orConditions[0] as ProgramScopeFilter;
      }
      if (orConditions.length > 1) {
        return { $or: orConditions } as ProgramScopeFilter;
      }
      if (user.facultyCodes?.length) {
        return { facultyCode: { $in: user.facultyCodes } };
      }
      return { _id: { $in: ['__NONE__'] } };
    }
    return { status: 'ACTIVE' };
  }

  async findProgramsByIds(
    ids: string[],
  ): Promise<Array<{ _id: string; code: string; name: string }>> {
    if (!ids.length) {
      return [];
    }
    const programs = await this.programsRepository.findPrograms({ _id: { $in: ids } });
    return programs.map((p) => ({
      _id: p._id.toString(),
      code: p.code,
      name: p.name,
    }));
  }

  async findProgramIdsInScope(facultyCodes: string[], majorCodes: string[]): Promise<string[]> {
    const conditions: Array<Record<string, unknown>> = [];
    if (facultyCodes.length) {
      conditions.push({ facultyCode: { $in: facultyCodes } });
    }
    if (majorCodes.length) {
      conditions.push({ majorCode: { $in: majorCodes } });
    }
    if (!conditions.length) {
      return [];
    }
    const programs = await this.programsRepository.findPrograms({ $or: conditions });
    return programs.map((p) => p._id.toString());
  }

  async findFacultiesForCoordinator(
    isAllScope: boolean,
    userFacultyCodes: string[],
  ): Promise<Array<{ code: string; name: string }>> {
    const facultyCodes = !isAllScope && userFacultyCodes.length ? userFacultyCodes : undefined;
    const faculties = await this.programsRepository.findActiveFaculties(facultyCodes);
    return faculties.map((f) => ({ code: f.code, name: f.name }));
  }

  async findMajorsForCoordinator(
    isAllScope: boolean,
    userFacultyCodes: string[],
    userMajorCodes: string[],
  ): Promise<Array<{ code: string; facultyCode: string; name: string }>> {
    const faculties = !isAllScope && userFacultyCodes.length ? userFacultyCodes : undefined;
    let majors = await this.programsRepository.findActiveMajors(faculties);
    if (!isAllScope && userMajorCodes.length) {
      majors = majors.filter(
        (m) =>
          userMajorCodes.includes(m.code) ||
          (m.facultyCode && userFacultyCodes.includes(m.facultyCode)),
      );
    }
    return majors.map((m) => ({ code: m.code, facultyCode: m.facultyCode, name: m.name }));
  }

  async countProgramsById(id: string): Promise<number> {
    const program = await this.programsRepository.findProgramById(id);
    return program ? 1 : 0;
  }

  async countActiveProgramsByIds(ids: string[], majorCodes?: string[]): Promise<number> {
    if (!ids.length) {
      return 0;
    }
    const filter: Record<string, unknown> = {
      _id: { $in: ids },
    };
    if (majorCodes && majorCodes.length > 0) {
      filter.majorCode = { $in: majorCodes };
    }
    const programs = await this.programsRepository.findPrograms(filter);
    return programs.length;
  }

  async findFacultyCodesByMajorCodes(majorCodes: string[]): Promise<string[]> {
    if (!majorCodes.length) {
      return [];
    }
    const majors = await this.programsRepository.findActiveMajors();
    return majors
      .filter((m) => majorCodes.includes(m.code) && m.facultyCode)
      .map((m) => m.facultyCode);
  }

  async findMajorCodesByFacultyCodes(facultyCodes: string[]): Promise<string[]> {
    if (!facultyCodes.length) {
      return [];
    }
    const majors = await this.programsRepository.findActiveMajors(facultyCodes);
    return majors.map((m) => m.code);
  }

  async findProgramsForCoordinatorOptions(
    isAllScope: boolean,
    userFacultyCodes: string[],
    userMajorCodes: string[],
  ): Promise<
    Array<{ _id: string; code: string; facultyCode: string; majorCode: string; name: string }>
  > {
    const conditions: Array<Record<string, unknown>> = [];
    if (!isAllScope) {
      if (userFacultyCodes.length) {
        conditions.push({ facultyCode: { $in: userFacultyCodes } });
      }
      if (userMajorCodes.length) {
        conditions.push({ majorCode: { $in: userMajorCodes } });
      }
    }
    const filter: Record<string, unknown> = {
      status: { $ne: 'INACTIVE' },
    };
    if (conditions.length) {
      filter.$or = conditions;
    }
    const programs = await this.programsRepository.findPrograms(filter);
    return programs
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((p) => ({
        _id: p._id.toString(),
        code: p.code,
        facultyCode: p.facultyCode,
        majorCode: p.majorCode,
        name: p.name,
      }));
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
