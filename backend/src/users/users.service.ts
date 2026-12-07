import { forwardRef, Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { hash } from 'bcrypt';
import { type ClientSession, type Connection, type Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { type AuthUser } from '../auth/auth.types';
import { BCRYPT_COST } from '../auth/demo-users.data';
import { type RbacScope, ROLE_BASE_PERMISSIONS, ROLE_DEFAULT_SCOPES } from '../auth/rbac.types';
import { AuthSessionsRepository } from '../auth/repositories/auth-sessions.repository';
import { UsersRepository } from '../auth/repositories/users.repository';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { resolveEffectiveScopes, type RoleDocument, RoleEntity } from '../auth/schemas/role.schema';
import { SYSTEM_PERMISSIONS } from '../auth/system-permissions.data';
import { TokenBlacklistService } from '../auth/token-blacklist.service';
import {
  ConflictDomainError,
  ForbiddenDomainError,
  NotFoundDomainError,
  ValidationDomainError,
} from '../common/errors/domain.error';
import { ErrorCode } from '../common/errors/error-code';
import { type AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import { MailerService } from '../notifications/mailer.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationStreamService } from '../notifications/services/notification-stream.service';
import { ProgramsService } from '../programs/programs.service';
import { ScoringService } from '../scoring/scoring.service';
import { AddCoordinatorDto } from './dto/add-coordinator.dto';
import { AssignCoordinatorDelegationDto } from './dto/assign-coordinator-delegation.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListCoordinatorsQueryDto } from './dto/list-coordinators-query.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import {
  type CoordinatorHelperDeps,
  executeAddCoordinator,
  executeAssignCoordinatorDelegation,
  executeListCoordinators,
  executeRevokeCoordinatorDelegation,
} from './users-coordinator.helper';
import {
  generateRandomUserPassword,
  sendAccountLockedMail,
  sendAccountUnlockedMail,
  sendPasswordResetMail,
  sendUserWelcomeMail,
} from './users-email.util';
import {
  assertAssignableRoleExistsAndActive,
  assertNonSystemRoleAssignment,
  assertPermissionOverridesAllowed,
  assertRoleAssignmentAllowed,
  executeGetCreationOptions,
  sanitizeUserRecord,
  searchShareStaffUsers,
} from './users-policy.util';

export interface PaginatedCoordinatorResponse {
  items: CoordinatorDelegationResponse[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface UserResponse {
  createdAt: string;
  permissionGrants: string[];
  permissionRevocations: string[];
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
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(RoleEntity.name)
    private readonly roleModel: Model<RoleDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    private readonly usersRepository: UsersRepository,
    @Inject(forwardRef(() => ProgramsService))
    private readonly programsService: ProgramsService,
    @Inject(forwardRef(() => ScoringService))
    private readonly scoringService: ScoringService,
    @Optional()
    private readonly authSessionsRepository?: AuthSessionsRepository,
    @Optional()
    private readonly tokenBlacklistService?: TokenBlacklistService,
    @Optional()
    private readonly mailerService?: MailerService,
    @Optional()
    private readonly notificationsService?: NotificationsService,
    @Optional()
    private readonly notificationStreamService?: NotificationStreamService,
  ) {}

  private coordinatorDeps(): CoordinatorHelperDeps {
    return {
      assertProgramIdsExist: (programIds, majorCodes) =>
        this.assertProgramIdsExist(programIds, majorCodes),
      authUserModel: this.authUserModel,
      connection: this.connection,
      createAudit: (actor, action, entityType, entityId, details, session) =>
        this.createAudit(actor, action, entityType, entityId, details, session),
      hasAllScope: (user, permissionCode) => this.hasAllScope(user, permissionCode),
      notificationStreamService: this.notificationStreamService,
      programsService: this.programsService,
      scoringService: this.scoringService,
      usersRepository: this.usersRepository,
    };
  }

  private async resolveRolePermissionScopes(
    roleCodes: string[],
    permissionCode: string,
  ): Promise<RbacScope[] | null> {
    if (!this.roleModel?.find || roleCodes.length === 0) {
      return null;
    }
    const query = this.roleModel.find({ code: { $in: roleCodes } });
    const roles: RoleEntity[] = query?.lean ? await query.lean().exec() : await query;
    const scopes = new Set<RbacScope>();
    for (const role of roles ?? []) {
      if (role.status === 'INACTIVE' && role.code !== 'SYSTEM_ADMINISTRATOR') {
        continue;
      }
      const perm = (role.permissions ?? []).find((p) => p.permissionCode === permissionCode);
      if (perm) {
        resolveEffectiveScopes(perm).forEach((s) => scopes.add(s));
      } else if (
        !role.permissionsConfigured &&
        (ROLE_BASE_PERMISSIONS[role.code] ?? []).includes(permissionCode)
      ) {
        const defaultScope =
          ROLE_DEFAULT_SCOPES[role.code] === 'PROGRAM'
            ? 'MAJOR'
            : ((ROLE_DEFAULT_SCOPES[role.code] as RbacScope | undefined) ?? 'ALL');
        scopes.add(defaultScope);
      }
    }
    return scopes.size > 0 ? Array.from(scopes) : null;
  }

  private async hasAllScope(user: AuthUser, permissionCode: string): Promise<boolean> {
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return true;
    }
    const scopes = await this.resolveRolePermissionScopes(user.roleCodes, permissionCode);
    return scopes ? scopes.includes('ALL') : false;
  }

  async listUsers(user: AuthUser, query: ListUsersQueryDto) {
    const isAllScope = await this.hasAllScope(user, 'USER_READ');

    const filter: Record<string, unknown> = {};
    if (query.role) {
      filter.role = query.role;
    }
    if (query.status) {
      filter.status = query.status;
    }
    if (query.facultyCode) {
      filter.facultyCodes = query.facultyCode.trim().toUpperCase();
    }
    if (query.majorCode) {
      filter.majorCodes = query.majorCode.trim().toUpperCase();
    }

    const andConditions: Array<Record<string, unknown>> = [];

    if (!isAllScope) {
      const effectiveScopes = (await this.resolveRolePermissionScopes(
        user.roleCodes,
        'USER_READ',
      )) ?? ['FACULTY', 'MAJOR'];

      if (!effectiveScopes.includes('ALL')) {
        const scopeConditions: Array<Record<string, unknown>> = [];

        const userFaculties = new Set<string>(user.facultyCodes ?? []);
        if (user.majorCodes?.length) {
          const facultyCodesFromMajors = await this.programsService.findFacultyCodesByMajorCodes(
            user.majorCodes,
          );
          facultyCodesFromMajors.forEach((fc) => userFaculties.add(fc));
        }
        const facultyList = Array.from(userFaculties);

        if (effectiveScopes.includes('FACULTY') && facultyList.length > 0) {
          const majorCodesInFaculty =
            await this.programsService.findMajorCodesByFacultyCodes(facultyList);

          scopeConditions.push({
            $or: [
              { facultyCodes: { $in: facultyList } },
              ...(majorCodesInFaculty.length > 0
                ? [{ majorCodes: { $in: majorCodesInFaculty } }]
                : []),
            ],
          });
        }

        if (effectiveScopes.includes('MAJOR') && user.majorCodes?.length) {
          scopeConditions.push({ majorCodes: { $in: user.majorCodes } });
        }

        scopeConditions.push({ _id: user.id });

        if (scopeConditions.length) {
          andConditions.push({ $or: scopeConditions });
        }
      }
    }

    if (query.search?.trim()) {
      const search = query.search.trim();
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      andConditions.push({
        $or: [{ name: regex }, { institutionalCode: regex }, { institutionalEmail: regex }],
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
      items: users.map((u) => sanitizeUserRecord(u)),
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
      throw new NotFoundDomainError(
        ErrorCode.USER_NOT_FOUND,
        'Không tìm thấy tài khoản người dùng.',
      );
    }

    if (!isSystemAdmin) {
      const isSelf = record.id === user.id;
      const inMajor = record.majorCodes?.some((code) => user.majorCodes.includes(code));
      const inFaculty = record.facultyCodes?.some((code) => user.facultyCodes.includes(code));
      if (!isSelf && !inMajor && !inFaculty) {
        throw new ForbiddenDomainError(
          ErrorCode.PERMISSION_DENIED,
          'Tài khoản này không thuộc phạm vi quản lý của bạn.',
        );
      }
    }

    return sanitizeUserRecord(record);
  }

  listAssignablePermissions(role?: string) {
    const isStudentRole = role?.trim().toUpperCase() === 'STUDENT';
    return SYSTEM_PERMISSIONS.filter((permission) =>
      isStudentRole ? permission.resource === 'ACHIEVEMENT' : permission.resource !== 'ACHIEVEMENT',
    );
  }

  async createUser(user: AuthUser, dto: CreateUserDto): Promise<UserResponse> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    await assertAssignableRoleExistsAndActive(this.roleModel, dto.role);

    if (!isSystemAdmin) {
      assertNonSystemRoleAssignment(dto.role);
      const dtoFaculties = dto.facultyCodes?.map((c) => c.trim().toUpperCase()) ?? [];
      const dtoMajors = dto.majorCodes?.map((c) => c.trim().toUpperCase()) ?? [];

      const inFacultyScope = dtoFaculties.every((code) => user.facultyCodes.includes(code));
      const inMajorScope = dtoMajors.every((code) => user.majorCodes.includes(code));

      if ((dtoFaculties.length > 0 && !inFacultyScope) || (dtoMajors.length > 0 && !inMajorScope)) {
        throw new ForbiddenDomainError(
          ErrorCode.PERMISSION_DENIED,
          'Bạn chỉ có thể tạo tài khoản thuộc phạm vi khoa/ngành của mình.',
        );
      }
    }

    await this.assertProgramIdsExist(
      dto.programIds,
      isSystemAdmin ? undefined : await this.managedMajorCodes(user),
    );

    const existingCode = await this.usersRepository.findByIdentifier(dto.institutionalCode);
    if (existingCode) {
      throw new ConflictDomainError(
        ErrorCode.USER_ALREADY_EXISTS,
        'Mã định danh đã tồn tại trên hệ thống.',
      );
    }
    const existingEmail = await this.usersRepository.findByIdentifier(dto.institutionalEmail);
    if (existingEmail) {
      throw new ConflictDomainError(
        ErrorCode.USER_ALREADY_EXISTS,
        'Email đã tồn tại trên hệ thống.',
      );
    }

    const plainPassword = dto.password?.trim() || generateRandomUserPassword();
    const passwordHash = await hash(plainPassword, BCRYPT_COST);

    const record = await this.usersRepository.createUser({
      facultyCodes: dto.facultyCodes?.map((c) => c.trim().toUpperCase()),
      institutionalCode: dto.institutionalCode.trim().toLowerCase(),
      institutionalEmail: dto.institutionalEmail.trim().toLowerCase(),
      majorCodes: dto.majorCodes?.map((c) => c.trim().toUpperCase()),
      name: dto.name.trim(),
      passwordHash,
      programIds: dto.programIds?.map((id) => id.trim()),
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

    await sendUserWelcomeMail(
      this.mailerService,
      this.logger,
      record.email,
      record.name,
      record.institutionalCode,
      plainPassword,
    );

    return sanitizeUserRecord(record);
  }

  async updateUser(user: AuthUser, id: string, dto: UpdateUserDto): Promise<UserResponse> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

    const existing = await this.usersRepository.findById(id);
    if (!existing) {
      throw new NotFoundDomainError(
        ErrorCode.USER_NOT_FOUND,
        'Không tìm thấy tài khoản người dùng.',
      );
    }

    if (existing.id === user.id && dto.status === 'DISABLED') {
      throw new ValidationDomainError(
        ErrorCode.VALIDATION_FAILED,
        'Bạn không thể tự khóa tài khoản đang đăng nhập của chính mình.',
      );
    }

    if (dto.role !== undefined) {
      await assertAssignableRoleExistsAndActive(this.roleModel, dto.role);
    }

    if (!isSystemAdmin) {
      if (existing.role === 'SYSTEM_ADMINISTRATOR') {
        throw new ForbiddenDomainError(
          ErrorCode.PERMISSION_DENIED,
          'Chỉ Quản trị viên hệ thống mới có thể cập nhật tài khoản quản trị viên hệ thống.',
        );
      }
      if (dto.role !== undefined && dto.role !== existing.role) {
        assertRoleAssignmentAllowed(user, existing.role ?? 'STUDENT', dto.role);
      }
      assertPermissionOverridesAllowed(
        user,
        existing.role ?? 'STUDENT',
        dto.permissionGrants,
        dto.permissionRevocations,
        existing.permissionGrants ?? [],
      );
      const isSelf = existing.id === user.id;
      const inMajor = existing.majorCodes?.some((code) => user.majorCodes.includes(code));
      const inFaculty = existing.facultyCodes?.some((code) => user.facultyCodes.includes(code));
      if (!isSelf && !inMajor && !inFaculty) {
        throw new ForbiddenDomainError(
          ErrorCode.PERMISSION_DENIED,
          'Tài khoản này không thuộc phạm vi quản lý của bạn.',
        );
      }

      const dtoFaculties = dto.facultyCodes?.map((code) => code.trim().toUpperCase()) ?? [];
      const dtoMajors = dto.majorCodes?.map((code) => code.trim().toUpperCase()) ?? [];
      if (
        (dtoFaculties.length > 0 &&
          !dtoFaculties.every((code) => user.facultyCodes.includes(code))) ||
        (dtoMajors.length > 0 && !dtoMajors.every((code) => user.majorCodes.includes(code)))
      ) {
        throw new ForbiddenDomainError(
          ErrorCode.PERMISSION_DENIED,
          'Bạn chỉ có thể gán phạm vi khoa/ngành thuộc quyền quản lý của mình.',
        );
      }
    }

    await this.assertProgramIdsExist(
      dto.programIds,
      isSystemAdmin ? undefined : await this.managedMajorCodes(user),
    );

    if (dto.institutionalEmail) {
      const emailUser = await this.usersRepository.findByIdentifier(dto.institutionalEmail);
      if (emailUser && emailUser.id !== id) {
        throw new ConflictDomainError(
          ErrorCode.USER_ALREADY_EXISTS,
          'Email đã được sử dụng bởi tài khoản khác.',
        );
      }
    }

    let passwordHash: string | undefined;
    if (dto.password?.trim()) {
      passwordHash = await hash(dto.password.trim(), BCRYPT_COST);
    }

    const updated = await this.usersRepository.updateUser(id, {
      facultyCodes: dto.facultyCodes?.map((c) => c.trim().toUpperCase()),
      permissionGrants: dto.permissionGrants,
      permissionRevocations: dto.permissionRevocations,
      institutionalEmail: dto.institutionalEmail?.trim().toLowerCase(),
      majorCodes: dto.majorCodes?.map((c) => c.trim().toUpperCase()),
      name: dto.name?.trim(),
      passwordHash,
      programIds: dto.programIds?.map((id) => id.trim()),
      role: dto.role,
      status: dto.status,
    });

    if (!updated) {
      throw new NotFoundDomainError(
        ErrorCode.USER_NOT_FOUND,
        'Không thể cập nhật tài khoản người dùng.',
      );
    }

    const statusChanged = dto.status !== undefined && dto.status !== existing.status;
    const isLocking = statusChanged && dto.status === 'DISABLED';
    const isUnlocking = statusChanged && dto.status === 'ACTIVE';

    if (isLocking) {
      if (this.authSessionsRepository) {
        await this.authSessionsRepository.revokeAllForUser(id);
      }
      if (this.tokenBlacklistService) {
        await this.tokenBlacklistService.blacklistUser(id);
      }
      await sendAccountLockedMail(this.mailerService, this.logger, updated.email, updated.name);
    } else if (isUnlocking) {
      if (this.tokenBlacklistService) {
        await this.tokenBlacklistService.unblacklistUser(id);
      }
      await sendAccountUnlockedMail(this.mailerService, this.logger, updated.email, updated.name);
    }

    const permissionsChanged =
      dto.role !== undefined ||
      dto.permissionGrants !== undefined ||
      dto.permissionRevocations !== undefined ||
      dto.facultyCodes !== undefined ||
      dto.majorCodes !== undefined ||
      dto.programIds !== undefined;
    if (permissionsChanged && !isLocking) {
      this.notificationStreamService?.sendEventToUser(id, 'permissions.updated', {
        userId: id,
        updatedAt: new Date().toISOString(),
      });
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

    return sanitizeUserRecord(updated);
  }

  async resetUserPassword(user: AuthUser, id: string): Promise<{ message: string }> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

    const existing = await this.usersRepository.findById(id);
    if (!existing) {
      throw new NotFoundDomainError(
        ErrorCode.USER_NOT_FOUND,
        'Không tìm thấy tài khoản người dùng.',
      );
    }
    if (!isSystemAdmin) {
      if (existing.role === 'SYSTEM_ADMINISTRATOR') {
        throw new ForbiddenDomainError(
          ErrorCode.PERMISSION_DENIED,
          'Chỉ Quản trị viên hệ thống mới có thể cấp lại mật khẩu cho tài khoản quản trị viên hệ thống.',
        );
      }
      const isSelf = existing.id === user.id;
      const inMajor = existing.majorCodes?.some((code) => user.majorCodes.includes(code));
      const inFaculty = existing.facultyCodes?.some((code) => user.facultyCodes.includes(code));
      if (!isSelf && !inMajor && !inFaculty) {
        throw new ForbiddenDomainError(
          ErrorCode.PERMISSION_DENIED,
          'Tài khoản này không thuộc phạm vi quản lý của bạn.',
        );
      }
    }

    const newPassword = generateRandomUserPassword();
    const passwordHash = await hash(newPassword, BCRYPT_COST);

    await this.usersRepository.updateUser(id, { passwordHash });

    if (this.authSessionsRepository) {
      await this.authSessionsRepository.revokeAllForUser(id);
    }
    if (this.tokenBlacklistService) {
      await this.tokenBlacklistService.blacklistUser(id);
    }

    await sendPasswordResetMail(
      this.mailerService,
      this.logger,
      existing.email,
      existing.name,
      newPassword,
    );

    if (this.notificationsService) {
      try {
        await this.notificationsService.createNotification({
          channel: 'IN_APP',
          message:
            'Quản trị viên đã cấp lại mật khẩu cho tài khoản của bạn. Mật khẩu mới đã được gửi về email trường của bạn.',
          recipientUserId: existing.id,
          title: 'Mật khẩu của bạn đã được cấp lại',
          type: 'PASSWORD_RESET',
        });
      } catch (err) {
        this.logger.warn(
          `Could not create in-app notification: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.createAudit(
          user,
          'RESET_PASSWORD',
          'AuthUser',
          existing.id,
          {
            institutionalCode: existing.institutionalCode,
            name: existing.name,
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    return { message: 'Mật khẩu mới đã được cấp và gửi về email người dùng.' };
  }

  listCoordinatorsForMajorHead(
    user: AuthUser,
    query: ListCoordinatorsQueryDto & { page: number },
  ): Promise<PaginatedCoordinatorResponse>;
  listCoordinatorsForMajorHead(
    user: AuthUser,
    query?: ListCoordinatorsQueryDto,
  ): Promise<CoordinatorDelegationResponse[]>;
  listCoordinatorsForMajorHead(
    user: AuthUser,
    query?: ListCoordinatorsQueryDto,
  ): Promise<CoordinatorDelegationResponse[] | PaginatedCoordinatorResponse> {
    return executeListCoordinators(this.coordinatorDeps(), user, query);
  }

  assignCoordinatorDelegation(
    user: AuthUser,
    coordinatorId: string,
    dto: AssignCoordinatorDelegationDto,
  ): Promise<CoordinatorDelegationResponse> {
    return executeAssignCoordinatorDelegation(this.coordinatorDeps(), user, coordinatorId, dto);
  }

  addCoordinator(user: AuthUser, dto: AddCoordinatorDto): Promise<CoordinatorDelegationResponse> {
    return executeAddCoordinator(this.coordinatorDeps(), user, dto);
  }

  revokeCoordinatorDelegation(user: AuthUser, coordinatorId: string): Promise<{ message: string }> {
    return executeRevokeCoordinatorDelegation(this.coordinatorDeps(), user, coordinatorId);
  }

  getCreationOptions(user: AuthUser) {
    return executeGetCreationOptions(this.coordinatorDeps(), user);
  }

  private async managedMajorCodes(user: AuthUser): Promise<string[] | undefined> {
    const majorCodes = new Set(user.majorCodes);
    if (user.facultyCodes.length) {
      (await this.programsService.findMajorCodesByFacultyCodes(user.facultyCodes)).forEach((code) =>
        majorCodes.add(code),
      );
    }
    return majorCodes.size ? [...majorCodes] : undefined;
  }

  private async assertProgramIdsExist(programIds?: string[], majorCodes?: string[]): Promise<void> {
    if (!programIds?.length) {
      return;
    }

    const ids = [...new Set(programIds.map((id) => id.trim()))];
    const count = await this.programsService.countActiveProgramsByIds(ids, majorCodes);
    if (count !== ids.length) {
      throw new ValidationDomainError(
        ErrorCode.PROGRAM_SCOPE_VIOLATION,
        'Một hoặc nhiều chương trình không tồn tại hoặc ngoài phạm vi.',
      );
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

  searchShareUsers(_user: AuthUser, q?: string) {
    return searchShareStaffUsers(this.authUserModel, q);
  }
}
