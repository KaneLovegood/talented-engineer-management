import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { hash } from 'bcrypt';
import { type ClientSession, type Connection, type Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import {
  personTypeForRole,
  type AuthUser,
  type AuthUserRecord,
} from '../auth/auth.types';
import { BCRYPT_COST } from '../auth/demo-users.data';
import { UsersRepository } from '../auth/repositories/users.repository';
import { AuthUserEntity, type AuthUserDocument } from '../auth/schemas/auth-user.schema';
import {
  RolePermissionEntity,
  type RolePermissionDocument,
  resolveEffectiveScopes,
} from '../auth/schemas/role-permission.schema';
import { AuditLogEntity, type AuditLogDocument } from '../database/schemas/audit-log.schema';
import { FacultyEntity, type FacultyDocument } from '../programs/schemas/faculty.schema';
import { MajorEntity, type MajorDocument } from '../programs/schemas/major.schema';
import { ProgramEntity, type ProgramDocument } from '../programs/schemas/program.schema';
import {
  ScoringRuleSetEntity,
  type ScoringRuleSetDocument,
} from '../scoring/schemas/scoring-set.schema';
import { AddCoordinatorDto } from './dto/add-coordinator.dto';
import { AssignCoordinatorDelegationDto } from './dto/assign-coordinator-delegation.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { StaffProfileEntity, type StaffProfileDocument } from './schemas/staff-profile.schema';
import { StudentProfileEntity, type StudentProfileDocument } from './schemas/student-profile.schema';

export interface UserResponse {
  createdAt: string;
  email: string;
  facultyCodes: string[];
  id: string;
  institutionalCode: string;
  majorCodes: string[];
  name: string;
  programIds: string[];
  role: string;
  status: 'ACTIVE' | 'DISABLED';
}

export interface CoordinatorDelegationResponse extends UserResponse {
  assignedPrograms: Array<{ code: string; id: string; name: string }>;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(RolePermissionEntity.name)
    private readonly rolePermissionModel: Model<RolePermissionDocument>,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(StudentProfileEntity.name)
    private readonly studentProfileModel: Model<StudentProfileDocument>,
    @InjectModel(StaffProfileEntity.name)
    private readonly staffProfileModel: Model<StaffProfileDocument>,
    private readonly usersRepository: UsersRepository,
  ) { }

  async listUsers(user: AuthUser, query: ListUsersQueryDto) {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

    const filter: Record<string, unknown> = {};
    if (query.role) filter.role = query.role;
    if (query.status) filter.status = query.status;
    if (query.facultyCode) filter.facultyCodes = query.facultyCode.trim().toUpperCase();
    if (query.majorCode) filter.majorCodes = query.majorCode.trim().toUpperCase();

    const andConditions: Array<Record<string, unknown>> = [];

    if (!isSystemAdmin) {
      // Resolve effective scopes for USER_READ from DB (supports multi-scope)
      const userReadPerm = await this.rolePermissionModel
        .findOne({ roleCode: { $in: user.roleCodes }, permissionCode: 'USER_READ' })
        .lean()
        .exec();

      const effectiveScopes = userReadPerm
        ? resolveEffectiveScopes(userReadPerm)
        : ['FACULTY', 'MAJOR']; // fallback: same as FACULTY + MAJOR

      if (!effectiveScopes.includes('ALL')) {
        const scopeConditions: Array<Record<string, unknown>> = [];

        // 1. Resolve all faculties the user belongs to (directly or via their majors)
        const userFaculties = new Set<string>(user.facultyCodes ?? []);
        if (user.majorCodes?.length) {
          const userMajors = await this.majorModel
            .find({ code: { $in: user.majorCodes } })
            .select('facultyCode')
            .lean()
            .exec();
          userMajors.forEach((m) => {
            if (m.facultyCode) userFaculties.add(m.facultyCode);
          });
        }
        const facultyList = Array.from(userFaculties);

        // 2. If FACULTY scope: match users by facultyCodes OR any major belonging to this faculty
        if (effectiveScopes.includes('FACULTY') && facultyList.length > 0) {
          const facultyMajors = await this.majorModel
            .find({ facultyCode: { $in: facultyList } })
            .select('code')
            .lean()
            .exec();
          const majorCodesInFaculty = facultyMajors.map((m) => m.code);

          scopeConditions.push({
            $or: [
              { facultyCodes: { $in: facultyList } },
              ...(majorCodesInFaculty.length > 0
                ? [{ majorCodes: { $in: majorCodesInFaculty } }]
                : []),
            ],
          });
        }

        // 3. If MAJOR scope: match users having the user's majorCodes
        if (effectiveScopes.includes('MAJOR') && user.majorCodes?.length) {
          scopeConditions.push({ majorCodes: { $in: user.majorCodes } });
        }

        // 4. ALWAYS include the current user's own account so they can always view themselves
        scopeConditions.push({ _id: user.id });

        if (scopeConditions.length) {
          andConditions.push({ $or: scopeConditions });
        }
      }
      // If effectiveScopes includes 'ALL' → no scope restriction, see everything
    }

    if (query.search?.trim()) {
      const search = query.search.trim();
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      andConditions.push({
        $or: [
          { name: regex },
          { institutionalCode: regex },
          { institutionalEmail: regex },
        ],
      });
    }

    if (andConditions.length) {
      filter.$and = andConditions;
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const { total, users } = await this.usersRepository.findUsers(filter, { limit, skip });
    const totalPages = Math.ceil(total / limit);

    return {
      items: users.map((u) => this.sanitizeUser(u)),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async getUserById(user: AuthUser, id: string): Promise<UserResponse> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const record = await this.usersRepository.findById(id);
    if (!record) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }

    if (!isSystemAdmin) {
      const isSelf = record.id === user.id;
      const inMajor = record.majorCodes?.some((code) => user.majorCodes.includes(code));
      const inFaculty = record.facultyCodes?.some((code) => user.facultyCodes.includes(code));
      if (!isSelf && !inMajor && !inFaculty) {
        throw new ForbiddenException('Tài khoản này không thuộc phạm vi quản lý của bạn.');
      }
    }

    return this.sanitizeUser(record);
  }

  async createUser(user: AuthUser, dto: CreateUserDto): Promise<UserResponse> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

    if (!isSystemAdmin) {
      const dtoFaculties = dto.facultyCodes?.map((c) => c.trim().toUpperCase()) ?? [];
      const dtoMajors = dto.majorCodes?.map((c) => c.trim().toUpperCase()) ?? [];

      const inFacultyScope = dtoFaculties.every((code) => user.facultyCodes.includes(code));
      const inMajorScope = dtoMajors.every((code) => user.majorCodes.includes(code));

      if ((dtoFaculties.length > 0 && !inFacultyScope) || (dtoMajors.length > 0 && !inMajorScope)) {
        throw new ForbiddenException('Bạn chỉ có thể tạo tài khoản thuộc phạm vi khoa/ngành của mình.');
      }
    }

    await this.assertProgramIdsExist(dto.programIds);

    const existingCode = await this.usersRepository.findByIdentifier(dto.institutionalCode);
    if (existingCode) {
      throw new ConflictException('Mã định danh đã tồn tại trên hệ thống.');
    }
    const existingEmail = await this.usersRepository.findByIdentifier(dto.institutionalEmail);
    if (existingEmail) {
      throw new ConflictException('Email đã tồn tại trên hệ thống.');
    }

    const passwordHash = await hash(dto.password, BCRYPT_COST);

    let record!: AuthUserRecord;
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        record = await this.usersRepository.createUser(
          {
            facultyCodes: dto.facultyCodes?.map((c) => c.trim().toUpperCase()),
            institutionalCode: dto.institutionalCode.trim().toLowerCase(),
            institutionalEmail: dto.institutionalEmail.trim().toLowerCase(),
            majorCodes: dto.majorCodes?.map((c) => c.trim().toUpperCase()),
            name: dto.name.trim(),
            passwordHash,
            programIds: dto.programIds?.map((id) => id.trim()),
            role: dto.role,
            status: dto.status ?? 'ACTIVE',
          },
          session,
        );
        await this.createProfile(record, session);
        await this.createAudit(
          user,
          'CREATE_USER',
          'AuthUser',
          record.id,
          {
            createdRole: record.role,
            institutionalCode: record.institutionalCode,
            name: record.name,
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    return this.sanitizeUser(record!);
  }

  async updateUser(user: AuthUser, id: string, dto: UpdateUserDto): Promise<UserResponse> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

    const existing = await this.usersRepository.findById(id);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }
    await this.assertProgramIdsExist(dto.programIds);

    if (!isSystemAdmin) {
      const isSelf = existing.id === user.id;
      const inMajor = existing.majorCodes?.some((code) => user.majorCodes.includes(code));
      const inFaculty = existing.facultyCodes?.some((code) => user.facultyCodes.includes(code));
      if (!isSelf && !inMajor && !inFaculty) {
        throw new ForbiddenException('Tài khoản này không thuộc phạm vi quản lý của bạn.');
      }
    }

    if (dto.institutionalEmail) {
      const emailUser = await this.usersRepository.findByIdentifier(dto.institutionalEmail);
      if (emailUser && emailUser.id !== id) {
        throw new ConflictException('Email đã được sử dụng bởi tài khoản khác.');
      }
    }

    if (dto.role && personTypeForRole(dto.role) !== existing.personType) {
      throw new ConflictException({
        code: 'PERSON_TYPE_ROLE_CONFLICT',
        message: 'Không thể chuyển đổi giữa tài khoản sinh viên và nhân sự.',
      });
    }

    let passwordHash: string | undefined;
    if (dto.password?.trim()) {
      passwordHash = await hash(dto.password.trim(), BCRYPT_COST);
    }

    const updated = await this.usersRepository.updateUser(id, {
      facultyCodes: dto.facultyCodes?.map((c) => c.trim().toUpperCase()),
      institutionalEmail: dto.institutionalEmail?.trim().toLowerCase(),
      majorCodes: dto.majorCodes?.map((c) => c.trim().toUpperCase()),
      name: dto.name?.trim(),
      passwordHash,
      programIds: dto.programIds?.map((id) => id.trim()),
      role: dto.role,
      status: dto.status,
    });

    if (!updated) {
      throw new NotFoundException('Không thể cập nhật tài khoản người dùng.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.createAudit(
          user,
          'UPDATE_USER',
          'AuthUser',
          id,
          {
            updatedFields: Object.keys(dto),
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    return this.sanitizeUser(updated);
  }

  async listCoordinatorsForMajorHead(user: AuthUser): Promise<CoordinatorDelegationResponse[]> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead = user.roleCodes.includes('MAJOR_HEAD');

    if (!isSystemAdmin && !isMajorHead) {
      throw new ForbiddenException('Bạn không có quyền truy cập danh sách người phụ trách.');
    }

    const filter: Record<string, unknown> = { role: 'KSTN_PROGRAM_COORDINATOR' };
    if (!isSystemAdmin) {
      const orConditions: Array<Record<string, unknown>> = [];
      if (user.majorCodes.length) {
        orConditions.push({ majorCodes: { $in: user.majorCodes } });
      }
      if (user.facultyCodes.length) {
        orConditions.push({ facultyCodes: { $in: user.facultyCodes } });
      }
      if (orConditions.length) {
        filter.$or = orConditions;
      }
    }

    const coordinators = await this.usersRepository.findCoordinators(filter);
    if (!coordinators.length) return [];

    const coordinatorIds = coordinators.map((c) => c.id);
    const allProgramIds = [
      ...new Set(coordinators.flatMap((c) => c.programIds ?? [])),
    ];

    const [programs, delegatedRuleSets] = await Promise.all([
      allProgramIds.length
        ? this.programModel
            .find({ _id: { $in: allProgramIds } })
            .select({ _id: 1, code: 1, name: 1 })
            .lean<Array<{ _id: string; code: string; name: string }>>()
            .exec()
        : Promise.resolve([] as Array<{ _id: string; code: string; name: string }>),
      this.ruleSetModel
        .find({
          allowedCoordinatorIds: { $in: coordinatorIds },
          deletedAt: null,
          isActive: true,
        })
        .select({ _id: 1, allowedCoordinatorIds: 1, name: 1, programId: 1 })
        .lean<
          Array<{
            _id: string;
            allowedCoordinatorIds?: string[];
            name: string;
            programId: string;
          }>
        >()
        .exec(),
    ]);

    const programById = new Map<string, { code: string; name: string }>();
    for (const p of programs) {
      programById.set(p._id.toString(), { code: p.code, name: p.name || p.code });
    }

    return coordinators.map((coordinator) => {
      const assignedPrograms = (coordinator.programIds ?? []).map((id) => ({
        code: programById.get(id)?.code ?? id,
        id,
        name: programById.get(id)?.name ?? id,
      }));

      const coordinatorRuleSets = delegatedRuleSets
        .filter((rs) => rs.allowedCoordinatorIds?.includes(coordinator.id))
        .map((rs) => ({
          id: rs._id,
          name: rs.name,
          programId: rs.programId,
        }));

      return {
        ...this.sanitizeUser(coordinator),
        assignedPrograms,
        delegatedRuleSets: coordinatorRuleSets,
      };
    });
  }

  async assignCoordinatorDelegation(
    user: AuthUser,
    coordinatorId: string,
    dto: AssignCoordinatorDelegationDto,
  ): Promise<CoordinatorDelegationResponse> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead = user.roleCodes.includes('MAJOR_HEAD');

    if (!isSystemAdmin && !isMajorHead) {
      throw new ForbiddenException('Bạn không có quyền phân quyền cho người phụ trách.');
    }

    const coordinator = await this.usersRepository.findById(coordinatorId);
    if (!coordinator || coordinator.role !== 'KSTN_PROGRAM_COORDINATOR') {
      throw new NotFoundException('Không tìm thấy tài khoản người phụ trách.');
    }

    if (!isSystemAdmin) {
      const inMajor = coordinator.majorCodes?.some((code) => user.majorCodes.includes(code));
      const inFaculty = coordinator.facultyCodes?.some((code) => user.facultyCodes.includes(code));
      if (!inMajor && !inFaculty) {
        throw new ForbiddenException(
          'Người phụ trách này không thuộc phạm vi ngành/khoa do bạn quản lý.',
        );
      }
    }

    let nextProgramIds = coordinator.programIds ?? [];
    if (dto.programIds !== undefined) {
      const normalizedProgramIds = dto.programIds.map((id) => id.trim());
      if (!isSystemAdmin) {
        // Validate programs belong to Major Head's major
        const programsInMajor = await this.programModel
          .find({ majorCode: { $in: user.majorCodes } })
          .select({ _id: 1 })
          .lean()
          .exec();
        const allowedMajorProgramIds = new Set(programsInMajor.map((p) => p._id.toString()));

        for (const id of normalizedProgramIds) {
          if (!allowedMajorProgramIds.has(id)) {
            throw new BadRequestException(
              `Chương trình ${id} không thuộc ngành do bạn quản lý.`,
            );
          }
        }

        // Retain programs outside this major that coordinator already had
        const outsidePrograms = (coordinator.programIds ?? []).filter(
          (id) => !allowedMajorProgramIds.has(id),
        );
        nextProgramIds = [...new Set([...outsidePrograms, ...normalizedProgramIds])];
      } else {
        await this.assertProgramIdsExist(normalizedProgramIds);
        nextProgramIds = normalizedProgramIds;
      }
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        if (dto.programIds !== undefined) {
          await this.authUserModel.updateOne(
            { _id: coordinatorId },
            { $set: { programIds: nextProgramIds } },
            { session },
          );
        }

        if (dto.scoringRuleSetIds !== undefined) {
          const targetRuleSetIds = dto.scoringRuleSetIds;
          if (!isSystemAdmin) {
            // Validate all target rule sets belong to Major Head
            const ruleSetsInMajor = await this.ruleSetModel
              .find({
                _id: { $in: targetRuleSetIds },
                deletedAt: null,
                $or: [
                  { ownerMajorHeadId: user.id },
                  { majorCode: { $in: user.majorCodes } },
                ],
              })
              .select({ _id: 1 })
              .session(session)
              .lean()
              .exec();
            if (ruleSetsInMajor.length !== targetRuleSetIds.length) {
              throw new BadRequestException(
                'Một hoặc nhiều bộ tiêu chí không thuộc thẩm quyền của bạn.',
              );
            }

            // Remove coordinator from previous rule sets in this major that are no longer assigned
            await this.ruleSetModel.updateMany(
              {
                _id: { $nin: targetRuleSetIds },
                allowedCoordinatorIds: coordinatorId,
                $or: [
                  { ownerMajorHeadId: user.id },
                  { majorCode: { $in: user.majorCodes } },
                ],
              },
              { $pull: { allowedCoordinatorIds: coordinatorId } },
              { session },
            );
          }

          if (targetRuleSetIds.length) {
            await this.ruleSetModel.updateMany(
              { _id: { $in: targetRuleSetIds } },
              { $addToSet: { allowedCoordinatorIds: coordinatorId } },
              { session },
            );
          }
        }

        await this.createAudit(
          user,
          'DELEGATE_COORDINATOR_PERMISSIONS',
          'AuthUser',
          coordinatorId,
          {
            assignedProgramIds: nextProgramIds,
            assignedRuleSetIds: dto.scoringRuleSetIds ?? null,
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    const coordinators = await this.listCoordinatorsForMajorHead(user);
    const updated = coordinators.find((c) => c.id === coordinatorId);
    if (!updated) {
      throw new ConflictException('Không thể tải lại thông tin người phụ trách vừa cập nhật.');
    }
    return updated;
  }

  async addCoordinator(
    user: AuthUser,
    dto: AddCoordinatorDto,
  ): Promise<CoordinatorDelegationResponse> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead = user.roleCodes.includes('MAJOR_HEAD');

    if (!isSystemAdmin && !isMajorHead) {
      throw new ForbiddenException('Bạn không có quyền thêm hoặc phân công người phụ trách.');
    }
    await this.assertProgramIdsExist(dto.programIds, isSystemAdmin ? undefined : user.majorCodes);

    let coordinatorId: string;

    if (dto.userId) {
      const existingUser = await this.usersRepository.findById(dto.userId);
      if (!existingUser) {
        throw new NotFoundException('Không tìm thấy tài khoản người dùng được chọn.');
      }
      if (existingUser.personType !== 'STAFF') {
        throw new ConflictException({
          code: 'PERSON_TYPE_ROLE_CONFLICT',
          message: 'Không thể chuyển đổi giữa tài khoản sinh viên và nhân sự.',
        });
      }
      coordinatorId = existingUser.id;
      // Upgrade role to KSTN_PROGRAM_COORDINATOR if not already
      await this.authUserModel.updateOne(
        { _id: coordinatorId },
        { $set: { role: 'KSTN_PROGRAM_COORDINATOR' } },
      );
    } else {
      if (!dto.name?.trim() || !dto.institutionalCode?.trim() || !dto.email?.trim()) {
        throw new BadRequestException(
          'Vui lòng cung cấp đầy đủ thông tin: Họ tên, Mã định danh và Email.',
        );
      }
      const existingCode = await this.usersRepository.findByIdentifier(
        dto.institutionalCode.trim(),
      );
      if (existingCode) {
        throw new ConflictException(`Mã định danh hoặc email '${dto.institutionalCode}' đã được sử dụng.`);
      }
      const existingEmail = await this.usersRepository.findByIdentifier(
        dto.email.trim(),
      );
      if (existingEmail) {
        throw new ConflictException(`Email hoặc mã định danh '${dto.email}' đã được sử dụng.`);
      }
      const passwordHash = await hash('Password@123', BCRYPT_COST);
      coordinatorId = (await this.createUser(user, {
        facultyCodes: dto.facultyCodes ?? (isSystemAdmin ? [] : user.facultyCodes),
        institutionalCode: dto.institutionalCode,
        institutionalEmail: dto.email,
        majorCodes: dto.majorCodes ?? (isSystemAdmin ? [] : user.majorCodes),
        name: dto.name,
        password: 'Password@123',
        programIds: [],
        role: 'KSTN_PROGRAM_COORDINATOR',
        status: 'ACTIVE',
      })).id;
    }

    return this.assignCoordinatorDelegation(user, coordinatorId, {
      programIds: dto.programIds ?? [],
      scoringRuleSetIds: dto.scoringRuleSetIds ?? [],
    });
  }

  async revokeCoordinatorDelegation(
    user: AuthUser,
    coordinatorId: string,
  ): Promise<{ message: string }> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead = user.roleCodes.includes('MAJOR_HEAD');

    const coordinator = await this.usersRepository.findById(coordinatorId);
    if (!coordinator) {
      throw new NotFoundException('Không tìm thấy tài khoản người phụ trách.');
    }

    if (!isSystemAdmin && isMajorHead) {
      const inMajor = coordinator.majorCodes?.some((code) => user.majorCodes.includes(code));
      const inFaculty = coordinator.facultyCodes?.some((code) => user.facultyCodes.includes(code));
      if (!inMajor && !inFaculty) {
        throw new ForbiddenException(
          'Người phụ trách này không thuộc phạm vi ngành/khoa do bạn quản lý.',
        );
      }
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        // Clear programIds
        await this.authUserModel.updateOne(
          { _id: coordinatorId },
          { $set: { programIds: [] } },
          { session },
        );

        // Remove from all rule sets
        await this.ruleSetModel.updateMany(
          { allowedCoordinatorIds: coordinatorId },
          { $pull: { allowedCoordinatorIds: coordinatorId } },
          { session },
        );

        await this.createAudit(
          user,
          'REVOKE_COORDINATOR_DELEGATION',
          'AuthUser',
          coordinatorId,
          { previousProgramIds: coordinator.programIds },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    return { message: `Đã hủy phân công người phụ trách ${coordinator.name} thành công.` };
  }

  async getCreationOptions(user: AuthUser) {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead = user.roleCodes.includes('MAJOR_HEAD');

    if (!isSystemAdmin && !isMajorHead) {
      throw new ForbiddenException('Bạn không có quyền truy cập tùy chọn này.');
    }

    const [faculties, majors, programs, ruleSets, availableUsers] = await Promise.all([
      this.facultyModel.find({ isActive: true }).sort({ name: 1 }).lean().exec(),
      this.majorModel
        .find({
          isActive: true,
          ...(!isSystemAdmin && user.facultyCodes.length
            ? { facultyCode: { $in: user.facultyCodes } }
            : {}),
        })
        .sort({ name: 1 })
        .lean()
        .exec(),
      this.programModel
        .find({
          status: { $ne: 'INACTIVE' },
          ...(!isSystemAdmin && user.majorCodes.length
            ? { majorCode: { $in: user.majorCodes } }
            : {}),
        })
        .sort({ code: 1 })
        .lean()
        .exec(),
      this.ruleSetModel
        .find({
          deletedAt: null,
          isActive: true,
          ...(!isSystemAdmin
            ? {
              $or: [
                { ownerMajorHeadId: user.id },
                { majorCode: { $in: user.majorCodes } },
              ],
            }
            : {}),
        })
        .select({ _id: 1, majorCode: 1, name: 1, programId: 1 })
        .sort({ name: 1 })
        .lean()
        .exec(),
      this.authUserModel
        .find({
          role: {
            $in: [
              'FACULTY_ADMINISTRATOR',
              'FACULTY_LEADERSHIP_REPRESENTATIVE',
              'MAJOR_HEAD',
              'KSTN_PROGRAM_COORDINATOR',
              'ACADEMIC_AFFAIRS_REPRESENTATIVE',
            ],
          },
          ...(!isSystemAdmin && user.majorCodes.length
            ? { majorCodes: { $in: user.majorCodes } }
            : {}),
        })
        .select({
          _id: 1,
          name: 1,
          institutionalCode: 1,
          institutionalEmail: 1,
          majorCodes: 1,
          role: 1,
        })
        .sort({ name: 1 })
        .lean()
        .exec(),
    ]);

    return {
      availableUsers: availableUsers.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        code: u.institutionalCode,
        email: u.institutionalEmail,
        majorCodes: u.majorCodes ?? [],
        role: u.role,
      })),
      faculties: faculties.map((f) => ({ code: f.code, name: f.name })),
      majors: majors.map((m) => ({
        code: m.code,
        facultyCode: m.facultyCode,
        name: m.name,
      })),
      programs: programs.map((p) => ({
        code: p.code,
        facultyCode: p.facultyCode,
        id: p._id.toString(),
        majorCode: p.majorCode,
        name: p.name,
      })),
      ruleSets: ruleSets.map((rs) => ({
        id: rs._id,
        majorCode: rs.majorCode,
        name: rs.name,
        programId: rs.programId,
      })),
    };
  }

  private sanitizeUser(user: AuthUserRecord): UserResponse {
    return {
      createdAt: user.createdAt ?? new Date().toISOString(),
      email: user.email,
      facultyCodes: user.facultyCodes ?? [],
      id: user.id,
      institutionalCode: user.institutionalCode,
      majorCodes: user.majorCodes ?? [],
      name: user.name,
      programIds: user.programIds ?? [],
      role: user.role ?? 'STUDENT',
      status: user.status,
    };
  }

  private assertSystemAdministrator(user: AuthUser): void {
    if (!user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      throw new ForbiddenException('Chỉ Quản trị viên hệ thống có quyền thực hiện thao tác này.');
    }
  }

  private async assertProgramIdsExist(programIds?: string[], majorCodes?: string[]): Promise<void> {
    if (!programIds?.length) return;

    const ids = [...new Set(programIds.map((id) => id.trim()))];
    const count = await this.programModel
      .countDocuments({
        _id: { $in: ids },
        ...(majorCodes ? { majorCode: { $in: majorCodes } } : {}),
      })
      .exec();
    if (count !== ids.length) {
      throw new BadRequestException('Một hoặc nhiều chương trình không tồn tại hoặc ngoài phạm vi.');
    }
  }

  private async createAudit(
    actor: AuthUser,
    action: string,
    entityType: string,
    entityId: string,
    details: Record<string, unknown>,
    session: ClientSession,
  ): Promise<void> {
    await this.auditModel.create(
      [
        {
          _id: uuidv7(),
          action,
          actorRole: actor.roleCodes[0] ?? 'SYSTEM_ADMINISTRATOR',
          actorUserId: actor.id,
          entityId,
          entityType,
          metadata: details,
        },
      ],
      { session },
    );
  }

  private async createProfile(record: AuthUserRecord, session: ClientSession): Promise<void> {
    if (record.personType === 'STUDENT') {
      await this.studentProfileModel.create([{ userId: record.id }], { session });
      return;
    }
    await this.staffProfileModel.create([{ userId: record.id }], { session });
  }
}
