import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model } from 'mongoose';

import { type AuthUser } from '../auth/auth.types';
import {
  type RbacScope,
  ROLE_BASE_PERMISSIONS,
  ROLE_DEFAULT_SCOPES,
  SYSTEM_PERMISSIONS,
} from '../auth/rbac.types';
import { AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { PermissionDocument, PermissionEntity } from '../auth/schemas/permission.schema';
import { RoleDocument, type RoleEmbeddedPermission, RoleEntity } from '../auth/schemas/role.schema';
import {
  REFERENCE_CACHE_KEYS,
  ReferenceCacheService,
} from '../common/cache/reference-cache.service';
import { NotificationStreamService } from '../notifications/services/notification-stream.service';
import { CloneRoleDto } from './dto/clone-role.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { ListRoleMembersQueryDto } from './dto/list-role-members-query.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto';
import { bootstrapRolesAndPermissions, defaultPermissionsForRole } from './roles-bootstrap.util';
import {
  broadcastRolePermissionsUpdated,
  buildRoleMemberScopeFilter,
  buildUserEffectivePermissions,
} from './roles-effective-permissions.util';

@Injectable()
export class RolesService implements OnModuleInit {
  private readonly logger = new Logger(RolesService.name);

  constructor(
    @InjectModel(RoleEntity.name)
    private readonly roleModel: Model<RoleDocument>,
    @InjectModel(PermissionEntity.name)
    private readonly permissionModel: Model<PermissionDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly userModel: Model<AuthUserDocument>,
    @Optional()
    @InjectConnection()
    private readonly connection?: Connection,
    @Optional()
    private readonly referenceCache?: ReferenceCacheService,
    @Optional()
    private readonly notificationStreamService?: NotificationStreamService,
  ) {}

  private getMemberScopeFilter(user?: AuthUser): Record<string, unknown> {
    return buildRoleMemberScopeFilter(user);
  }

  private notifyRolePermissionsChanged(roleCode: string): Promise<void> {
    return broadcastRolePermissionsUpdated({
      logger: this.logger,
      notificationStreamService: this.notificationStreamService,
      roleCode,
      userModel: this.userModel,
    });
  }

  private async withSession<T>(work: (session?: ClientSession) => Promise<T>): Promise<T> {
    if (!this.connection || typeof this.connection.startSession !== 'function') {
      return work();
    }
    let session: ClientSession | undefined;
    try {
      session = await this.connection.startSession();
    } catch {
      return work();
    }
    try {
      let result: T;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result!;
    } catch (error) {
      const isTxNotSupported =
        error instanceof Error &&
        (error.message.includes('Transaction numbers are only allowed on a replica set member') ||
          error.message.includes('Transactions are not supported'));
      if (isTxNotSupported) {
        this.logger.warn(
          'Transactions not supported on MongoDB connection; falling back to non-transactional execution.',
        );
        return work();
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async onModuleInit(): Promise<void> {
    await bootstrapRolesAndPermissions({
      permissionModel: this.permissionModel,
      referenceCache: this.referenceCache,
      roleModel: this.roleModel,
      userModel: this.userModel,
    });
  }

  async listRoles(user?: AuthUser) {
    const roles = await this.roleModel
      .find({
        code: { $nin: ['SYSTEM_ADMINISTRATOR', 'STUDENT'] },
      })
      .sort({ createdAt: 1 })
      .lean();

    const roleCodes = roles.map((r) => r.code);
    const userCounts = await this.userModel.aggregate<{ _id: string; count: number }>([
      { $match: { role: { $in: roleCodes }, ...this.getMemberScopeFilter(user) } },
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]);
    const countMap = new Map<string, number>(userCounts.map((item) => [item._id, item.count]));

    return roles.map((role) => {
      let permissionCount = role.permissions?.length || 0;
      if (permissionCount === 0 && !role.permissionsConfigured) {
        permissionCount = (ROLE_BASE_PERMISSIONS[role.code] ?? []).length;
      }

      return {
        ...role,
        userCount: countMap.get(role.code) || 0,
        permissionCount,
      };
    });
  }

  async listRoleMembers(code: string, user: AuthUser, query: ListRoleMembersQueryDto = {}) {
    const targetCode = code.trim().toUpperCase();
    if (targetCode === 'SYSTEM_ADMINISTRATOR' || targetCode === 'STUDENT') {
      throw new ForbiddenException('Không được phép xem thành viên của vai trò này.');
    }

    const role = await this.roleModel.findOne({ code: targetCode }).lean();
    if (!role) {
      throw new NotFoundException(`Không tìm thấy vai trò với mã: ${code}`);
    }

    const filter: Record<string, unknown> = {
      role: targetCode,
      ...this.getMemberScopeFilter(user),
    };

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const [total, members] = await Promise.all([
      this.userModel.countDocuments(filter).exec(),
      this.userModel
        .find(filter)
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .select('institutionalCode name institutionalEmail facultyCodes majorCodes status')
        .lean()
        .exec(),
    ]);

    return {
      items: members.map((member) => ({
        id: member._id.toString(),
        institutionalCode: member.institutionalCode,
        name: member.name,
        email: member.institutionalEmail,
        facultyCodes: member.facultyCodes ?? [],
        majorCodes: member.majorCodes ?? [],
        status: member.status,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
      role: { code: role.code, name: role.name },
    };
  }

  private async countUsersForRole(roleCode: string): Promise<number> {
    const countResult = this.userModel.countDocuments({ role: roleCode as any });
    if (countResult && typeof (countResult as any).exec === 'function') {
      return (countResult as any).exec();
    }
    return countResult;
  }

  async getRoleByCode(code: string, _user?: AuthUser) {
    const targetCode = code.toUpperCase();
    if (targetCode === 'SYSTEM_ADMINISTRATOR' || targetCode === 'STUDENT') {
      const userCount = await this.countUsersForRole(targetCode);
      const scopeType = ROLE_DEFAULT_SCOPES[targetCode] ?? 'ALL';
      return {
        code: targetCode,
        description:
          targetCode === 'STUDENT'
            ? 'Vai trò mặc định của sinh viên trên cổng thông tin KSTN.'
            : 'Vai trò quản trị tối cao của hệ thống.',
        isSystem: true,
        name: targetCode === 'STUDENT' ? 'Sinh viên' : 'Quản trị viên hệ thống',
        permissions: defaultPermissionsForRole(targetCode),
        permissionsConfigured: false,
        scopeType,
        status: 'ACTIVE' as const,
        userCount,
      };
    }

    const role = await this.roleModel.findOne({ code: targetCode }).lean();
    if (!role) {
      throw new NotFoundException(`Không tìm thấy vai trò với mã: ${code}`);
    }

    let effectivePermissions: RoleEmbeddedPermission[] = (role.permissions ?? []).map((p) => ({
      permissionCode: p.permissionCode,
      scope: p.scopes?.[0] ?? p.scope ?? 'ALL',
      scopes: p.scopes?.length ? p.scopes : [p.scope ?? 'ALL'],
    }));

    if (effectivePermissions.length === 0 && !role.permissionsConfigured) {
      effectivePermissions = defaultPermissionsForRole(role.code);
    }

    const userCount = await this.countUsersForRole(role.code);

    return {
      ...role,
      userCount,
      permissions: effectivePermissions,
    };
  }

  async createRole(dto: CreateRoleDto) {
    const code = dto.code.toUpperCase().trim();
    const existing = await this.roleModel.findOne({ code });
    if (existing) {
      throw new BadRequestException(`Mã vai trò '${code}' đã tồn tại.`);
    }

    const allPerms = await this.permissionModel.find().lean();
    const defaultPermScope: RbacScope =
      ((dto.scopeType === 'PROGRAM' ? 'MAJOR' : dto.scopeType) as RbacScope | undefined) || 'ALL';

    const matchedPerms =
      dto.preset === 'VIEWER'
        ? allPerms.filter((item) => item.action === 'READ')
        : dto.preset === 'EDITOR'
          ? allPerms.filter((item) => ['READ', 'CREATE', 'UPDATE'].includes(item.action))
          : dto.preset === 'MANAGER'
            ? allPerms.filter((item) =>
                ['READ', 'CREATE', 'UPDATE', 'DELETE'].includes(item.action),
              )
            : dto.preset === 'FULL_ACCESS'
              ? allPerms
              : [];

    const embeddedPermissions: RoleEmbeddedPermission[] = matchedPerms.map((p) => ({
      permissionCode: p.code,
      scope: defaultPermScope,
      scopes: [defaultPermScope],
    }));

    await this.withSession(async (session) => {
      const payload = {
        code,
        name: dto.name.trim(),
        description: dto.description?.trim() || '',
        scopeType: dto.scopeType || 'ALL',
        isSystem: false,
        permissionsConfigured: true,
        status: 'ACTIVE' as const,
        permissions: embeddedPermissions,
      };
      if (session) {
        await this.roleModel.create([payload], { session });
      } else {
        await this.roleModel.create(payload);
      }
    });

    await this.referenceCache?.invalidate(REFERENCE_CACHE_KEYS.ROLES_ALL);
    return this.getRoleByCode(code);
  }

  async updateRole(code: string, dto: UpdateRoleDto, user?: AuthUser) {
    const targetCode = code.toUpperCase();
    if (targetCode === 'SYSTEM_ADMINISTRATOR' || targetCode === 'STUDENT') {
      throw new ForbiddenException('Không được phép xem hoặc chỉnh sửa vai trò này.');
    }

    if (
      user &&
      user.roleCodes.includes(targetCode as any) &&
      !user.roleCodes.includes('SYSTEM_ADMINISTRATOR')
    ) {
      throw new ForbiddenException('Bạn không thể chỉnh sửa thông tin vai trò của chính mình.');
    }

    const role = await this.roleModel.findOne({ code: targetCode });
    if (!role) {
      throw new NotFoundException(`Không tìm thấy vai trò với mã: ${code}`);
    }

    const affectsAuthz = dto.status !== undefined || dto.scopeType !== undefined;

    if (dto.name !== undefined) {
      role.name = dto.name.trim();
    }
    if (dto.description !== undefined) {
      role.description = dto.description.trim();
    }
    if (dto.scopeType !== undefined) {
      role.scopeType = dto.scopeType;
    }
    if (dto.status !== undefined) {
      role.status = dto.status;
    }

    await role.save();
    await this.referenceCache?.invalidate(REFERENCE_CACHE_KEYS.ROLES_ALL);
    if (affectsAuthz) {
      await this.notifyRolePermissionsChanged(targetCode);
    }
    return this.getRoleByCode(code, user);
  }

  async cloneRole(sourceCode: string, dto: CloneRoleDto) {
    const sourceCodeUpper = sourceCode.toUpperCase().trim();
    if (sourceCodeUpper === 'SYSTEM_ADMINISTRATOR' || sourceCodeUpper === 'STUDENT') {
      throw new ForbiddenException('Không được phép nhân bản vai trò hệ thống đặc biệt này.');
    }
    const source = await this.getRoleByCode(sourceCode);
    const newCode = dto.newCode.toUpperCase().trim();

    const existing = await this.roleModel.findOne({ code: newCode });
    if (existing) {
      throw new BadRequestException(`Mã vai trò '${newCode}' đã tồn tại.`);
    }

    const embeddedPermissions: RoleEmbeddedPermission[] = (source.permissions ?? []).map((p) => ({
      permissionCode: p.permissionCode,
      scope: p.scope,
      scopes: p.scopes?.length ? p.scopes : [p.scope],
    }));

    await this.withSession(async (session) => {
      const payload = {
        code: newCode,
        name: dto.newName.trim(),
        description: dto.description?.trim() || `Nhân bản từ ${source.name}`,
        scopeType: (source as any).scopeType || 'ALL',
        isSystem: false,
        permissionsConfigured: true,
        status: 'ACTIVE' as const,
        permissions: embeddedPermissions,
      };
      if (session) {
        await this.roleModel.create([payload], { session });
      } else {
        await this.roleModel.create(payload);
      }
    });

    await this.referenceCache?.invalidate(REFERENCE_CACHE_KEYS.ROLES_ALL);
    return this.getRoleByCode(newCode);
  }

  async deleteRole(code: string) {
    const targetCode = code.toUpperCase();
    if (targetCode === 'SYSTEM_ADMINISTRATOR' || targetCode === 'STUDENT') {
      throw new ForbiddenException('Không được phép xóa vai trò này.');
    }

    const role = await this.roleModel.findOne({ code: targetCode });
    if (!role) {
      throw new NotFoundException(`Không tìm thấy vai trò với mã: ${code}`);
    }

    if (role.isSystem) {
      throw new BadRequestException('Không thể xóa vai trò hệ thống mặc định.');
    }

    const userCount = await this.countUsersForRole(role.code);
    if (userCount > 0) {
      throw new BadRequestException(
        `Không thể xóa vai trò đang có ${userCount} tài khoản liên kết. Vui lòng chuyển vai trò của các tài khoản này trước.`,
      );
    }

    await this.withSession(async (session) => {
      if (session) {
        await this.roleModel.deleteOne({ _id: role._id }, { session });
      } else {
        await this.roleModel.deleteOne({ _id: role._id });
      }
    });

    await this.referenceCache?.invalidate(REFERENCE_CACHE_KEYS.ROLES_ALL);
    return { message: `Đã xóa vai trò ${role.name} (${role.code}) thành công.` };
  }

  async listPermissions(role?: string) {
    const isStudentRole = role?.trim().toUpperCase() === 'STUDENT';
    const permissions = await (
      isStudentRole
        ? this.permissionModel.find({ resource: 'ACHIEVEMENT' })
        : this.permissionModel.find({ resource: { $ne: 'ACHIEVEMENT' } })
    )
      .sort({ resource: 1, action: 1 })
      .lean();
    if (permissions.length === 0) {
      return SYSTEM_PERMISSIONS.filter((p) =>
        isStudentRole ? p.resource === 'ACHIEVEMENT' : p.resource !== 'ACHIEVEMENT',
      );
    }
    return permissions;
  }

  async updateRolePermissions(code: string, dto: UpdateRolePermissionsDto, user?: AuthUser) {
    const targetCode = code.toUpperCase();
    if (targetCode === 'SYSTEM_ADMINISTRATOR' || targetCode === 'STUDENT') {
      throw new ForbiddenException('Không được phép xem hoặc chỉnh sửa vai trò này.');
    }

    if (
      user &&
      user.roleCodes.includes(targetCode as any) &&
      !user.roleCodes.includes('SYSTEM_ADMINISTRATOR')
    ) {
      throw new ForbiddenException('Bạn không thể chỉnh sửa ma trận quyền của chính vai trò mình.');
    }

    const role = await this.roleModel.findOne({ code: targetCode });
    if (!role) {
      throw new NotFoundException(`Không tìm thấy vai trò với mã: ${code}`);
    }

    const scopePriority: Record<string, number> = { ALL: 4, FACULTY: 3, MAJOR: 2, OWN: 1 };
    const embeddedPermissions: RoleEmbeddedPermission[] = dto.permissions.map((p) => {
      const effectiveScopes = p.scopes?.length ? p.scopes : [p.scope];
      const primaryScope = effectiveScopes.reduce((best, s) =>
        (scopePriority[s] ?? 0) > (scopePriority[best] ?? 0) ? s : best,
      );
      return {
        permissionCode: p.permissionCode.toUpperCase(),
        scope: primaryScope,
        scopes: effectiveScopes,
      };
    });

    await this.withSession(async (session) => {
      role.permissions = embeddedPermissions;
      role.permissionsConfigured = true;
      if (session) {
        await role.save({ session });
      } else {
        await role.save();
      }
    });

    await this.referenceCache?.invalidate(REFERENCE_CACHE_KEYS.ROLES_ALL);
    await this.notifyRolePermissionsChanged(role.code);
    return this.getRoleByCode(role.code, user);
  }

  async getUserEffectivePermissions(userId: string) {
    return buildUserEffectivePermissions({
      permissionModel: this.permissionModel,
      roleModel: this.roleModel,
      userId,
      userModel: this.userModel,
    });
  }
}
