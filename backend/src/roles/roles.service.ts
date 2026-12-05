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
import { CloneRoleDto } from './dto/clone-role.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { ListRoleMembersQueryDto } from './dto/list-role-members-query.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto';
import { migrateStudentAndProposalPermissions } from './rbac-permission-migration.util';

function defaultPermissionsForRole(roleCode: string): RoleEmbeddedPermission[] {
  const basePerms = ROLE_BASE_PERMISSIONS[roleCode] ?? [];
  const defaultScope =
    (ROLE_DEFAULT_SCOPES[roleCode] === 'PROGRAM' ? 'MAJOR' : ROLE_DEFAULT_SCOPES[roleCode]) ||
    'ALL';
  return basePerms.map((permissionCode) => ({
    permissionCode,
    scope: defaultScope as RbacScope,
    scopes: [defaultScope as RbacScope],
  }));
}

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
  ) {}

  private getMemberScopeFilter(user?: AuthUser): Record<string, unknown> {
    if (!user) {
      return {};
    }

    const allScopeRoles = new Set([
      'SYSTEM_ADMINISTRATOR',
      'SCHOOL_LEADERSHIP',
      'ACADEMIC_AFFAIRS_REPRESENTATIVE',
    ]);
    if (user.roleCodes.some((roleCode) => allScopeRoles.has(roleCode))) {
      return {};
    }

    const facultyScopeRoles = new Set([
      'FACULTY_ADMINISTRATOR',
      'FACULTY_LEADERSHIP_REPRESENTATIVE',
    ]);
    if (user.roleCodes.some((roleCode) => facultyScopeRoles.has(roleCode))) {
      return { facultyCodes: { $in: user.facultyCodes ?? [] } };
    }
    return { majorCodes: { $in: user.majorCodes ?? [] } };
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
    const [hadStudentCatalog, hadProposalCatalog] =
      typeof this.permissionModel.exists === 'function'
        ? await Promise.all([
            this.permissionModel.exists({ code: 'STUDENT_READ' }),
            this.permissionModel.exists({ code: 'PROPOSAL_READ' }),
          ])
        : [false, false];

    await this.permissionModel.bulkWrite(
      SYSTEM_PERMISSIONS.map((perm) => ({
        updateOne: {
          filter: { code: perm.code },
          update: {
            $set: {
              action: perm.action,
              code: perm.code,
              description: perm.description,
              name: perm.name,
              resource: perm.resource,
            },
          },
          upsert: true,
        },
      })),
    );

    const rolesWithLegacy = await this.roleModel.find({
      'permissions.permissionCode': { $regex: /^ACADEMIC_UNIT_/ },
    });
    for (const r of rolesWithLegacy) {
      const newPerms = [...(r.permissions || [])];
      for (const p of r.permissions || []) {
        if (p.permissionCode.startsWith('ACADEMIC_UNIT_')) {
          const action = p.permissionCode.replace('ACADEMIC_UNIT_', '');
          newPerms.push(
            { permissionCode: `FACULTY_${action}`, scope: p.scope, scopes: p.scopes },
            { permissionCode: `MAJOR_${action}`, scope: p.scope, scopes: p.scopes },
          );
        }
      }
      r.permissions = newPerms.filter((p) => !p.permissionCode.startsWith('ACADEMIC_UNIT_'));
      await r.save();
    }

    const rolesWithSysConfig = await this.roleModel.find({
      'permissions.permissionCode': { $regex: /^SYSTEM_CONFIG_/ },
    });
    for (const r of rolesWithSysConfig) {
      const perms = r.permissions || [];
      const hasSeo = perms.some((p) => p.permissionCode.startsWith('SEO_CONFIG_'));
      if (!hasSeo) {
        const added = perms
          .filter((p) => p.permissionCode.startsWith('SYSTEM_CONFIG_'))
          .map((p) => ({
            permissionCode: p.permissionCode.replace('SYSTEM_CONFIG_', 'SEO_CONFIG_'),
            scope: p.scope,
            scopes: p.scopes,
          }));
        r.permissions = [...perms, ...added];
        await r.save();
      }
    }

    const migratedNewCatalogs = await migrateStudentAndProposalPermissions({
      hadProposalCatalog: Boolean(hadProposalCatalog),
      hadStudentCatalog: Boolean(hadStudentCatalog),
      roleModel: this.roleModel,
      userModel: this.userModel,
    });

    const validCodes = SYSTEM_PERMISSIONS.map((p) => p.code);
    await this.permissionModel.deleteMany({ code: { $nin: validCodes } });
    await this.roleModel.updateMany(
      {},
      {
        $pull: {
          permissions: { permissionCode: { $nin: validCodes } },
        },
      },
    );

    for (const [code, scope] of Object.entries(ROLE_DEFAULT_SCOPES)) {
      await this.roleModel.updateOne(
        { code, $or: [{ scopeType: { $exists: false } }, { scopeType: null }] },
        { $set: { scopeType: scope } },
      );
    }

    for (const [roleCode, perms] of Object.entries(ROLE_BASE_PERMISSIONS)) {
      if (roleCode === 'SYSTEM_ADMINISTRATOR' || roleCode === 'STUDENT') {
        continue;
      }

      const existingRole = await this.roleModel.findOne({ code: roleCode });
      if (existingRole && !existingRole.permissionsConfigured) {
        const defaultScope =
          (ROLE_DEFAULT_SCOPES[roleCode] === 'PROGRAM' ? 'MAJOR' : ROLE_DEFAULT_SCOPES[roleCode]) ||
          'ALL';

        let modified = false;
        const currentPerms = Array.isArray(existingRole.permissions)
          ? [...existingRole.permissions]
          : [];

        for (const permCode of perms) {
          if (!currentPerms.some((p) => p.permissionCode === permCode)) {
            const scope =
              roleCode === 'MAJOR_HEAD' && permCode === 'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR'
                ? 'MAJOR'
                : roleCode === 'KSTN_PROGRAM_COORDINATOR' &&
                    permCode === 'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR'
                  ? 'OWN'
                  : defaultScope;
            currentPerms.push({
              permissionCode: permCode,
              scope: scope as RbacScope,
              scopes: [scope as RbacScope],
            });
            modified = true;
          }
        }

        if (modified) {
          existingRole.permissions = currentPerms;
          await existingRole.save();
        }
      }
    }

    if (migratedNewCatalogs) {
      await this.referenceCache?.invalidate(REFERENCE_CACHE_KEYS.ROLES_ALL);
    }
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

  async getRoleByCode(code: string, _user?: AuthUser) {
    const targetCode = code.toUpperCase();
    if (targetCode === 'SYSTEM_ADMINISTRATOR' || targetCode === 'STUDENT') {
      throw new ForbiddenException('Không được phép xem hoặc chỉnh sửa vai trò này.');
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

    const userCount = await this.userModel.countDocuments({ role: role.code as any });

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
    return this.getRoleByCode(code, user);
  }

  async cloneRole(sourceCode: string, dto: CloneRoleDto) {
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

    const userCount = await this.userModel.countDocuments({ role: role.code as any });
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

  async listPermissions() {
    const permissions = await this.permissionModel
      .find({ resource: { $ne: 'ACHIEVEMENT' } })
      .sort({ resource: 1, action: 1 })
      .lean();
    if (permissions.length === 0) {
      return SYSTEM_PERMISSIONS.filter((p) => p.resource !== 'ACHIEVEMENT');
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
    return this.getRoleByCode(role.code, user);
  }

  async getUserEffectivePermissions(userId: string) {
    const user = await this.userModel.findById(userId).lean();
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }

    const role = await this.roleModel.findOne({ code: user.role }).lean();
    let permissions: RoleEmbeddedPermission[] = role?.permissions ?? [];

    if (permissions.length === 0 && !role?.permissionsConfigured) {
      permissions = defaultPermissionsForRole(user.role);
    }

    const allPerms = await this.permissionModel.find().lean();
    const permDetailMap = new Map(allPerms.map((p) => [p.code, p]));

    const directScope =
      ROLE_DEFAULT_SCOPES[user.role] === 'PROGRAM'
        ? 'MAJOR'
        : ((ROLE_DEFAULT_SCOPES[user.role] as RbacScope | undefined) ?? 'ALL');
    const revokedPermissions = new Set(user.permissionRevocations ?? []);
    const effectiveList = permissions
      .filter((rp) => !revokedPermissions.has(rp.permissionCode))
      .map((rp) => {
        const def = permDetailMap.get(rp.permissionCode);
        return {
          permissionCode: rp.permissionCode,
          resource: def?.resource || rp.permissionCode.split('_')[0],
          action: def?.action || rp.permissionCode.split('_')[1],
          name: def?.name || rp.permissionCode,
          description: def?.description || '',
          scope: rp.scopes?.[0] ?? rp.scope ?? 'ALL',
          scopes: rp.scopes?.length ? rp.scopes : [rp.scope ?? 'ALL'],
        };
      });

    const rolePermissionCodes = new Set(permissions.map((permission) => permission.permissionCode));
    for (const permissionCode of user.permissionGrants ?? []) {
      if (revokedPermissions.has(permissionCode) || rolePermissionCodes.has(permissionCode)) {
        continue;
      }
      const definition = permDetailMap.get(permissionCode);
      effectiveList.push({
        permissionCode,
        resource: definition?.resource || permissionCode.split('_')[0],
        action: definition?.action || permissionCode.split('_').slice(1).join('_'),
        name: definition?.name || permissionCode,
        description: definition?.description || '',
        scope: directScope,
        scopes: [directScope],
      });
    }

    return {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.institutionalEmail,
        institutionalCode: user.institutionalCode,
        role: user.role,
        facultyCodes: user.facultyCodes,
        majorCodes: user.majorCodes,
        programIds: user.programIds,
        status: user.status,
        permissionGrants: user.permissionGrants ?? [],
        permissionRevocations: user.permissionRevocations ?? [],
      },
      role: role || { code: user.role, name: user.role },
      permissions: effectiveList,
    };
  }
}
