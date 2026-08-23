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

import { type AuthUser, type AuthUserRecord } from '../auth/auth.types';
import { BCRYPT_COST } from '../auth/demo-users.data';
import { UsersRepository } from '../auth/repositories/users.repository';
import { AuthUserEntity, type AuthUserDocument } from '../auth/schemas/auth-user.schema';
import { AuditLogEntity, type AuditLogDocument } from '../database/schemas/audit-log.schema';
import { FacultyEntity, type FacultyDocument } from '../programs/schemas/faculty.schema';
import { MajorEntity, type MajorDocument } from '../programs/schemas/major.schema';
import { ProgramEntity, type ProgramDocument } from '../programs/schemas/program.schema';
import {
  ScoringRuleSetEntity,
  type ScoringRuleSetDocument,
} from '../scoring/schemas/scoring-rule-set.schema';
import { AddCoordinatorDto } from './dto/add-coordinator.dto';
import { AssignCoordinatorDelegationDto } from './dto/assign-coordinator-delegation.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserDto } from './dto/update-user.dto';

export interface UserResponse {
  createdAt: string;
  email: string;
  facultyCodes: string[];
  id: string;
  institutionalCode: string;
  majorCodes: string[];
  name: string;
  programCodes: string[];
  role: string;
  status: 'ACTIVE' | 'DISABLED';
}

export interface CoordinatorDelegationResponse extends UserResponse {
  assignedPrograms: Array<{ code: string; name: string }>;
  delegatedRuleSets: Array<{ id: string; name: string; programId: string }>;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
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
    private readonly usersRepository: UsersRepository,
  ) { }

  async listUsers(user: AuthUser, query: ListUsersQueryDto) {
    this.assertSystemAdministrator(user);

    const filter: Record<string, unknown> = {};
    if (query.role) filter.role = query.role;
    if (query.status) filter.status = query.status;
    if (query.facultyCode) filter.facultyCodes = query.facultyCode.trim().toUpperCase();
    if (query.majorCode) filter.majorCodes = query.majorCode.trim().toUpperCase();

    if (query.search?.trim()) {
      const search = query.search.trim();
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { name: regex },
        { institutionalCode: regex },
        { institutionalEmail: regex },
      ];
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
    this.assertSystemAdministrator(user);
    const record = await this.usersRepository.findById(id);
    if (!record) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }
    return this.sanitizeUser(record);
  }

  async createUser(user: AuthUser, dto: CreateUserDto): Promise<UserResponse> {
    this.assertSystemAdministrator(user);

    const existingCode = await this.usersRepository.findByIdentifier(dto.institutionalCode);
    if (existingCode) {
      throw new ConflictException('Mã định danh đã tồn tại trên hệ thống.');
    }
    const existingEmail = await this.usersRepository.findByIdentifier(dto.institutionalEmail);
    if (existingEmail) {
      throw new ConflictException('Email đã tồn tại trên hệ thống.');
    }

    const passwordHash = await hash(dto.password, BCRYPT_COST);

    const record = await this.usersRepository.createUser({
      facultyCodes: dto.facultyCodes?.map((c) => c.trim().toUpperCase()),
      institutionalCode: dto.institutionalCode.trim().toLowerCase(),
      institutionalEmail: dto.institutionalEmail.trim().toLowerCase(),
      majorCodes: dto.majorCodes?.map((c) => c.trim().toUpperCase()),
      name: dto.name.trim(),
      passwordHash,
      programCodes: dto.programCodes?.map((c) => c.trim().toUpperCase()),
      role: dto.role,
      status: dto.status ?? 'ACTIVE',
    });

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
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

    return this.sanitizeUser(record);
  }

  async updateUser(user: AuthUser, id: string, dto: UpdateUserDto): Promise<UserResponse> {
    this.assertSystemAdministrator(user);

    const existing = await this.usersRepository.findById(id);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }

    if (dto.institutionalEmail) {
      const emailUser = await this.usersRepository.findByIdentifier(dto.institutionalEmail);
      if (emailUser && emailUser.id !== id) {
        throw new ConflictException('Email đã được sử dụng bởi tài khoản khác.');
      }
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
      programCodes: dto.programCodes?.map((c) => c.trim().toUpperCase()),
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
    const allProgramCodes = [
      ...new Set(coordinators.flatMap((c) => c.programCodes ?? [])),
    ];

    const [programs, delegatedRuleSets] = await Promise.all([
      allProgramCodes.length
        ? this.programModel
            .find({ code: { $in: allProgramCodes } })
            .select({ code: 1, name: 1 })
            .lean<Array<{ code: string; name: string }>>()
            .exec()
        : Promise.resolve([] as Array<{ code: string; name: string }>),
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

    const programNameByCode = new Map<string, string>();
    for (const p of programs) {
      if (p?.code) {
        programNameByCode.set(p.code, p.name || p.code);
      }
    }

    return coordinators.map((coordinator) => {
      const assignedPrograms: Array<{ code: string; name: string }> = (
        coordinator.programCodes ?? []
      ).map((code) => ({
        code,
        name: programNameByCode.get(code) ?? code,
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

    let nextProgramCodes = coordinator.programCodes ?? [];
    if (dto.programCodes !== undefined) {
      const normalizedProgramCodes = dto.programCodes.map((c) => c.trim().toUpperCase());
      if (!isSystemAdmin) {
        // Validate programs belong to Major Head's major
        const programsInMajor = await this.programModel
          .find({ majorCode: { $in: user.majorCodes } })
          .select({ code: 1 })
          .lean()
          .exec();
        const allowedMajorProgramCodes = new Set(programsInMajor.map((p) => p.code));

        for (const code of normalizedProgramCodes) {
          if (!allowedMajorProgramCodes.has(code)) {
            throw new BadRequestException(
              `Chương trình ${code} không thuộc ngành do bạn quản lý.`,
            );
          }
        }

        // Retain programs outside this major that coordinator already had
        const outsidePrograms = (coordinator.programCodes ?? []).filter(
          (code) => !allowedMajorProgramCodes.has(code),
        );
        nextProgramCodes = [...new Set([...outsidePrograms, ...normalizedProgramCodes])];
      } else {
        nextProgramCodes = normalizedProgramCodes;
      }
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        if (dto.programCodes !== undefined) {
          await this.authUserModel.updateOne(
            { _id: coordinatorId },
            { $set: { programCodes: nextProgramCodes } },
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
            assignedPrograms: nextProgramCodes,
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

    let coordinatorId: string;

    if (dto.userId) {
      const existingUser = await this.usersRepository.findById(dto.userId);
      if (!existingUser) {
        throw new NotFoundException('Không tìm thấy tài khoản người dùng được chọn.');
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
      const createdUser = await this.usersRepository.createUser({
        institutionalCode: dto.institutionalCode.trim().toUpperCase(),
        institutionalEmail: dto.email.trim().toLowerCase(),
        name: dto.name.trim(),
        passwordHash,
        role: 'KSTN_PROGRAM_COORDINATOR',
        facultyCodes: dto.facultyCodes ?? (isSystemAdmin ? [] : user.facultyCodes),
        majorCodes: dto.majorCodes ?? (isSystemAdmin ? [] : user.majorCodes),
        programCodes: [],
        status: 'ACTIVE',
      });
      coordinatorId = createdUser.id;
    }

    return this.assignCoordinatorDelegation(user, coordinatorId, {
      programCodes: dto.programCodes ?? [],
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
        // Clear programCodes
        await this.authUserModel.updateOne(
          { _id: coordinatorId },
          { $set: { programCodes: [] } },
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
          { previousPrograms: coordinator.programCodes },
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
      programCodes: user.programCodes ?? [],
      role: user.role ?? 'STUDENT',
      status: user.status,
    };
  }

  private assertSystemAdministrator(user: AuthUser): void {
    if (!user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      throw new ForbiddenException('Chỉ Quản trị viên hệ thống có quyền thực hiện thao tác này.');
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
}
