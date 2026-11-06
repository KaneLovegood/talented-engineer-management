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
import {
  isRolePermissionsMigrated,
  RoleDocument,
  type RoleEmbeddedPermission,
  RoleEntity,
} from '../auth/schemas/role.schema';
import {
  RolePermissionDocument,
  RolePermissionEntity,
} from '../auth/schemas/role-permission.schema';
import { CloneRoleDto } from './dto/clone-role.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { ListRoleMembersQueryDto } from './dto/list-role-members-query.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto';

const ROLE_LEVEL_HIERARCHY: Record<string, 'ALL' | 'FACULTY' | 'MAJOR' | 'OWN'> = {
  SYSTEM_ADMINISTRATOR: 'ALL',
  SCHOOL_LEADERSHIP: 'ALL',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'ALL',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'FACULTY',
  FACULTY_ADMINISTRATOR: 'FACULTY',
  MAJOR_HEAD: 'MAJOR',
  KSTN_PROGRAM_COORDINATOR: 'MAJOR',
  STUDENT: 'OWN',
};

@Injectable()
export class RolesService implements OnModuleInit {
  private readonly logger = new Logger(RolesService.name);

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

  constructor(
    @InjectModel(RoleEntity.name)
    private readonly roleModel: Model<RoleDocument>,
    @InjectModel(PermissionEntity.name)
    private readonly permissionModel: Model<PermissionDocument>,
    @InjectModel(RolePermissionEntity.name)
    private readonly rolePermissionModel: Model<RolePermissionDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly userModel: Model<AuthUserDocument>,
    @Optional()
    @InjectConnection()
    private readonly connection?: Connection,
  ) {}

  /**
   * Helper that runs work in a MongoDB transaction session if supported by the MongoDB connection,
   * with graceful fallback to non-transactional execution for standalone test environments.
   */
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

    // Migrate legacy ACADEMIC_UNIT permissions to FACULTY and MAJOR
    const academicUnitPerms = await this.rolePermissionModel
      .find({ permissionCode: { $regex: /^ACADEMIC_UNIT_/ } })
      .lean()
      .exec();
    for (const p of academicUnitPerms) {
      const action = p.permissionCode.replace('ACADEMIC_UNIT_', '');
      for (const res of ['FACULTY', 'MAJOR']) {
        await this.rolePermissionModel.updateOne(
          { roleCode: p.roleCode, permissionCode: `${res}_${action}` },
          { $set: { scope: p.scope, scopes: p.scopes } },
          { upsert: true },
        );
      }
    }
    await this.rolePermissionModel.deleteMany({ permissionCode: { $regex: /^ACADEMIC_UNIT_/ } });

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

    // Ensure roles with SYSTEM_CONFIG permissions receive SEO_CONFIG
    const sysConfigPerms = await this.rolePermissionModel
      .find({ permissionCode: { $regex: /^SYSTEM_CONFIG_/ } })
      .lean()
      .exec();
    for (const p of sysConfigPerms) {
      const action = p.permissionCode.replace('SYSTEM_CONFIG_', '');
      await this.rolePermissionModel.updateOne(
        { roleCode: p.roleCode, permissionCode: `SEO_CONFIG_${action}` },
        { $setOnInsert: { scope: p.scope, scopes: p.scopes } },
        { upsert: true },
      );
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

    // Clean up obsolete permissions not present in SYSTEM_PERMISSIONS
    const validCodes = SYSTEM_PERMISSIONS.map((p) => p.code);
    await this.permissionModel.deleteMany({ code: { $nin: validCodes } });
    await this.rolePermissionModel.deleteMany({ permissionCode: { $nin: validCodes } });
    await this.roleModel.updateMany(
      {},
      {
        $pull: {
          permissions: { permissionCode: { $nin: validCodes } },
        },
      },
    );

    // Sync missing scopeType on roles
    for (const [code, scope] of Object.entries(ROLE_DEFAULT_SCOPES)) {
      await this.roleModel.updateOne(
        { code, $or: [{ scopeType: { $exists: false } }, { scopeType: null }] },
        { $set: { scopeType: scope } },
      );
    }

    // Seed base permissions for unconfigured system roles
    for (const [roleCode, perms] of Object.entries(ROLE_BASE_PERMISSIONS)) {
      if (roleCode === 'SYSTEM_ADMINISTRATOR' || roleCode === 'STUDENT') {
        continue;
      }

      const existingRole = await this.roleModel.findOne({ code: roleCode });
      if (existingRole && (!existingRole.permissionsConfigured || existingRole.isSystem)) {
        const defaultScope =
          (ROLE_DEFAULT_SCOPES[roleCode] === 'PROGRAM' ? 'MAJOR' : ROLE_DEFAULT_SCOPES[roleCode]) ||
          'ALL';

        for (const permCode of perms) {
          const scope =
            roleCode === 'MAJOR_HEAD' && permCode === 'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR'
              ? 'MAJOR'
              : roleCode === 'KSTN_PROGRAM_COORDINATOR' &&
                  permCode === 'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR'
                ? 'OWN'
                : defaultScope;

          await this.rolePermissionModel.updateOne(
            { permissionCode: permCode, roleCode },
            {
              $setOnInsert: {
                permissionCode: permCode,
                roleCode,
                scopes: [scope],
              },
            },
            { upsert: true },
          );

          if (
            Array.isArray(existingRole.permissions) &&
            !existingRole.permissions.some((p) => p.permissionCode === permCode)
          ) {
            existingRole.permissions.push({
              permissionCode: permCode,
              scope: scope as RbacScope,
              scopes: [scope as RbacScope],
            });
            await existingRole.save();
          }
        }
      }
    }

    // Backfill role-embedded permissions for any unmigrated roles
    await this.backfillRoleEmbeddedPermissions();
  }

  async backfillRoleEmbeddedPermissions(): Promise<{ migratedCount: number }> {
    const roles = await this.roleModel.find().exec();
    const unmigratedRoles = roles.filter((role) => !isRolePermissionsMigrated(role));
    if (unmigratedRoles.length === 0) {
      return { migratedCount: 0 };
    }

    const unmigratedCodes = unmigratedRoles.map((r) => r.code);
    const legacyPerms = await this.rolePermissionModel
      .find({ roleCode: { $in: unmigratedCodes } })
      .lean()
      .exec();

    const legacyMap = new Map<string, RolePermissionDocument[]>();
    for (const p of legacyPerms) {
      const code = p.roleCode || (unmigratedRoles.length === 1 ? unmigratedRoles[0].code : '');
      if (code) {
        const list = legacyMap.get(code) || [];
        list.push(p as any);
        legacyMap.set(code, list);
      }
    }

    let migratedCount = 0;
    for (const role of unmigratedRoles) {
      let roleLegacyPerms = legacyMap.get(role.code);
      if (!roleLegacyPerms && legacyPerms.length > 0 && unmigratedRoles.length === 1) {
        roleLegacyPerms = legacyPerms as any;
      }
      roleLegacyPerms = roleLegacyPerms ?? [];
      let effectivePermissions: RoleEmbeddedPermission[] = [];

      if (roleLegacyPerms.length > 0) {
        effectivePermissions = roleLegacyPerms.map((p) => ({
          permissionCode: p.permissionCode,
          scope: (p.scopes?.[0] ?? p.scope ?? 'ALL') as RbacScope,
          scopes: (p.scopes?.length ? p.scopes : [p.scope ?? 'ALL']) as RbacScope[],
        }));
      } else if (!role.permissionsConfigured) {
        const basePerms = ROLE_BASE_PERMISSIONS[role.code] ?? [];
        const defaultScope =
          (ROLE_DEFAULT_SCOPES[role.code] === 'PROGRAM'
            ? 'MAJOR'
            : ROLE_DEFAULT_SCOPES[role.code]) || 'ALL';
        effectivePermissions = basePerms.map((p) => ({
          permissionCode: p,
          scope: defaultScope as RbacScope,
          scopes: [defaultScope as RbacScope],
        }));
      }

      role.permissions = effectivePermissions;
      role.permissionsMigratedAt = new Date();
      await role.save();
      migratedCount++;
    }

    return { migratedCount };
  }

  async listRoles(user?: AuthUser) {
    const roles = await this.roleModel
      .find({
        code: { $nin: ['SYSTEM_ADMINISTRATOR', 'STUDENT'] },
      })
      .sort({ createdAt: 1 })
      .lean();

    const roleCodes = roles.map((r) => r.code);

    // Aggregate user counts per role
    const userCounts = await this.userModel.aggregate<{ _id: string; count: number }>([
      { $match: { role: { $in: roleCodes }, ...this.getMemberScopeFilter(user) } },
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>(userCounts.map((item) => [item._id, item.count]));

    // Get permission count per role (read embedded permissions when migrated, fallback to legacy)
    const unmigratedCodes = roles.filter((r) => !isRolePermissionsMigrated(r)).map((r) => r.code);

    const legacyPermMap = new Map<string, number>();
    if (unmigratedCodes.length > 0) {
      const rolePermissions = await this.rolePermissionModel
        .find({
          roleCode: { $in: unmigratedCodes },
        })
        .lean();
      for (const rp of rolePermissions) {
        legacyPermMap.set(rp.roleCode, (legacyPermMap.get(rp.roleCode) || 0) + 1);
      }
    }

    return roles.map((role) => {
      let permissionCount = 0;
      if (isRolePermissionsMigrated(role)) {
        permissionCount = role.permissions?.length || 0;
      } else {
        permissionCount = legacyPermMap.get(role.code) || 0;
      }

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

  async getRoleByCode(code: string, user?: AuthUser) {
    const targetCode = code.toUpperCase();
    if (targetCode === 'SYSTEM_ADMINISTRATOR' || targetCode === 'STUDENT') {
      throw new ForbiddenException('Không được phép xem hoặc chỉnh sửa vai trò này.');
    }

    const role = await this.roleModel.findOne({ code: targetCode }).lean();
    if (!role) {
      throw new NotFoundException(`Không tìm thấy vai trò với mã: ${code}`);
    }

    let effectivePermissions: RoleEmbeddedPermission[] = [];

    if (isRolePermissionsMigrated(role)) {
      effectivePermissions = (role.permissions ?? []).map((p) => ({
        permissionCode: p.permissionCode,
        scope: p.scopes?.[0] ?? p.scope ?? 'ALL',
        scopes: p.scopes?.length ? p.scopes : [p.scope ?? 'ALL'],
      }));

      if (effectivePermissions.length === 0 && !role.permissionsConfigured) {
        const basePerms = ROLE_BASE_PERMISSIONS[role.code] ?? [];
        const defaultScope =
          (ROLE_DEFAULT_SCOPES[role.code] === 'PROGRAM'
            ? 'MAJOR'
            : ROLE_DEFAULT_SCOPES[role.code]) || 'ALL';
        effectivePermissions = basePerms.map((p) => ({
          permissionCode: p,
          scope: defaultScope as RbacScope,
          scopes: [defaultScope as RbacScope],
        }));
      }
    } else {
      const permissions = await this.rolePermissionModel.find({ roleCode: role.code }).lean();

      effectivePermissions = permissions.map((p) => ({
        permissionCode: p.permissionCode,
        scope: (p.scopes?.[0] ?? p.scope ?? 'ALL') as RbacScope,
        scopes: (p.scopes?.length ? p.scopes : [p.scope ?? 'ALL']) as RbacScope[],
      }));

      if (effectivePermissions.length === 0 && !role.permissionsConfigured) {
        const basePerms = ROLE_BASE_PERMISSIONS[role.code] ?? [];
        const defaultScope =
          (ROLE_DEFAULT_SCOPES[role.code] === 'PROGRAM'
            ? 'MAJOR'
            : ROLE_DEFAULT_SCOPES[role.code]) || 'ALL';
        effectivePermissions = basePerms.map((p) => ({
          permissionCode: p,
          scope: defaultScope as RbacScope,
          scopes: [defaultScope as RbacScope],
        }));
      }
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

    // Apply presets if provided
    const allPerms = await this.permissionModel.find().lean();
    const rolePermsToInsert: Array<{
      permissionCode: string;
      roleCode: string;
      scope: 'ALL' | 'FACULTY' | 'MAJOR' | 'OWN';
      scopes: Array<'ALL' | 'FACULTY' | 'MAJOR' | 'OWN'>;
    }> = [];

    const defaultPermScope = (dto.scopeType === 'PROGRAM' ? 'MAJOR' : dto.scopeType) || 'ALL';

    if (dto.preset === 'VIEWER') {
      for (const p of allPerms.filter((item) => item.action === 'READ')) {
        rolePermsToInsert.push({
          roleCode: code,
          permissionCode: p.code,
          scope: defaultPermScope,
          scopes: [defaultPermScope],
        });
      }
    } else if (dto.preset === 'EDITOR') {
      for (const p of allPerms.filter((item) =>
        ['READ', 'CREATE', 'UPDATE'].includes(item.action),
      )) {
        rolePermsToInsert.push({
          roleCode: code,
          permissionCode: p.code,
          scope: defaultPermScope,
          scopes: [defaultPermScope],
        });
      }
    } else if (dto.preset === 'MANAGER') {
      for (const p of allPerms.filter((item) =>
        ['READ', 'CREATE', 'UPDATE', 'DELETE'].includes(item.action),
      )) {
        rolePermsToInsert.push({
          roleCode: code,
          permissionCode: p.code,
          scope: defaultPermScope,
          scopes: [defaultPermScope],
        });
      }
    } else if (dto.preset === 'FULL_ACCESS') {
      for (const p of allPerms) {
        rolePermsToInsert.push({
          roleCode: code,
          permissionCode: p.code,
          scope: defaultPermScope,
          scopes: [defaultPermScope],
        });
      }
    }

    const embeddedPermissions: RoleEmbeddedPermission[] = rolePermsToInsert.map((p) => ({
      permissionCode: p.permissionCode,
      scope: (p as any).scope ?? p.scopes?.[0] ?? defaultPermScope,
      scopes: p.scopes?.length ? p.scopes : [defaultPermScope],
    }));

    await this.withSession(async (session) => {
      if (session) {
        await this.roleModel.create(
          [
            {
              code,
              name: dto.name.trim(),
              description: dto.description?.trim() || '',
              scopeType: dto.scopeType || 'ALL',
              isSystem: false,
              permissionsConfigured: true,
              status: 'ACTIVE',
              permissions: embeddedPermissions,
              permissionsMigratedAt: new Date(),
            },
          ],
          { session },
        );
      } else {
        await this.roleModel.create({
          code,
          name: dto.name.trim(),
          description: dto.description?.trim() || '',
          scopeType: dto.scopeType || 'ALL',
          isSystem: false,
          permissionsConfigured: true,
          status: 'ACTIVE',
          permissions: embeddedPermissions,
          permissionsMigratedAt: new Date(),
        });
      }

      if (rolePermsToInsert.length > 0) {
        if (session) {
          await this.rolePermissionModel.insertMany(rolePermsToInsert, { session });
        } else {
          await this.rolePermissionModel.insertMany(rolePermsToInsert);
        }
      }
    });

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
    return this.getRoleByCode(code, user);
  }

  async cloneRole(sourceCode: string, dto: CloneRoleDto) {
    const source = await this.getRoleByCode(sourceCode);
    const newCode = dto.newCode.toUpperCase().trim();

    const existing = await this.roleModel.findOne({ code: newCode });
    if (existing) {
      throw new BadRequestException(`Mã vai trò '${newCode}' đã tồn tại.`);
    }

    const embeddedPermissions: RoleEmbeddedPermission[] = (source.permissions ?? []).map(
      (p: any) => ({
        permissionCode: p.permissionCode,
        scope: p.scope,
        scopes: p.scopes?.length ? p.scopes : [p.scope],
      }),
    );

    await this.withSession(async (session) => {
      if (session) {
        await this.roleModel.create(
          [
            {
              code: newCode,
              name: dto.newName.trim(),
              description: dto.description?.trim() || `Nhân bản từ ${source.name}`,
              scopeType: (source as any).scopeType || 'ALL',
              isSystem: false,
              permissionsConfigured: true,
              status: 'ACTIVE',
              permissions: embeddedPermissions,
              permissionsMigratedAt: new Date(),
            },
          ],
          { session },
        );
      } else {
        await this.roleModel.create({
          code: newCode,
          name: dto.newName.trim(),
          description: dto.description?.trim() || `Nhân bản từ ${source.name}`,
          scopeType: (source as any).scopeType || 'ALL',
          isSystem: false,
          permissionsConfigured: true,
          status: 'ACTIVE',
          permissions: embeddedPermissions,
          permissionsMigratedAt: new Date(),
        });
      }

      if (source.permissions && source.permissions.length > 0) {
        const toInsert = source.permissions.map((p: any) => ({
          roleCode: newCode,
          permissionCode: p.permissionCode,
          scope: p.scopes?.[0] ?? p.scope ?? 'ALL',
          scopes: p.scopes?.length ? p.scopes : [p.scope ?? 'ALL'],
        }));
        if (session) {
          await this.rolePermissionModel.insertMany(toInsert, { session });
        } else {
          await this.rolePermissionModel.insertMany(toInsert);
        }
      }
    });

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
        await this.rolePermissionModel.deleteMany({ roleCode: role.code }, { session });
        await this.roleModel.deleteOne({ _id: role._id }, { session });
      } else {
        await this.rolePermissionModel.deleteMany({ roleCode: role.code });
        await this.roleModel.deleteOne({ _id: role._id });
      }
    });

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

    const embeddedPermissions: RoleEmbeddedPermission[] = [];
    const recordsToInsert =
      dto.permissions.length > 0
        ? dto.permissions.map((p) => {
            const effectiveScopes = p.scopes?.length ? p.scopes : [p.scope];
            const scopePriority: Record<string, number> = { ALL: 4, FACULTY: 3, MAJOR: 2, OWN: 1 };
            const primaryScope = effectiveScopes.reduce((best, s) =>
              (scopePriority[s] ?? 0) > (scopePriority[best] ?? 0) ? s : best,
            );
            return {
              roleCode: role.code,
              permissionCode: p.permissionCode.toUpperCase(),
              scope: primaryScope,
              scopes: effectiveScopes,
            };
          })
        : [];

    recordsToInsert.forEach((r) => {
      embeddedPermissions.push({
        permissionCode: r.permissionCode,
        scope: r.scope,
        scopes: r.scopes,
      });
    });

    await this.withSession(async (session) => {
      if (session) {
        await this.rolePermissionModel.deleteMany({ roleCode: role.code }, { session });
        if (recordsToInsert.length > 0) {
          await this.rolePermissionModel.insertMany(recordsToInsert, { session });
        }
        role.permissions = embeddedPermissions;
        role.permissionsMigratedAt = new Date();
        role.permissionsConfigured = true;
        await role.save({ session });
      } else {
        await this.rolePermissionModel.deleteMany({ roleCode: role.code });
        if (recordsToInsert.length > 0) {
          await this.rolePermissionModel.insertMany(recordsToInsert);
        }
        role.permissions = embeddedPermissions;
        role.permissionsMigratedAt = new Date();
        role.permissionsConfigured = true;
        await role.save();
      }
    });

    return this.getRoleByCode(role.code, user);
  }

  /**
   * Reconciles embedded role permissions with legacy role_permissions records.
   * Detects count mismatches, unmigrated roles, or divergent permission scopes.
   * In non-dry-run mode, repairs drift using transactional dual-write.
   */
  async reconcileRolePermissions(options: { dryRun?: boolean } = { dryRun: true }): Promise<{
    authoritativeSource: string;
    totalRoles: number;
    inSyncCount: number;
    driftedCount: number;
    repairedCount: number;
    discrepancies: Array<{
      roleCode: string;
      issue: string;
      embeddedCount: number;
      legacyCount: number;
    }>;
  }> {
    const roles = await this.roleModel.find().exec();
    const allLegacy = await this.rolePermissionModel.find().lean().exec();
    const legacyByRole = new Map<string, RolePermissionDocument[]>();
    for (const rp of allLegacy) {
      const list = legacyByRole.get(rp.roleCode) || [];
      list.push(rp as any);
      legacyByRole.set(rp.roleCode, list);
    }

    const discrepancies: Array<{
      roleCode: string;
      issue: string;
      embeddedCount: number;
      legacyCount: number;
    }> = [];

    let inSyncCount = 0;
    let repairedCount = 0;

    for (const role of roles) {
      const legacyPerms = legacyByRole.get(role.code) || [];
      const embeddedPerms = role.permissions || [];

      const countMatch = embeddedPerms.length === legacyPerms.length;
      let permMismatch = false;

      if (countMatch && isRolePermissionsMigrated(role)) {
        const legacySet = new Set(
          legacyPerms.map(
            (p) =>
              `${p.permissionCode}:${(p.scopes?.length ? p.scopes : [p.scope]).sort().join(',')}`,
          ),
        );
        for (const ep of embeddedPerms) {
          const key = `${ep.permissionCode}:${(ep.scopes?.length ? ep.scopes : [ep.scope]).sort().join(',')}`;
          if (!legacySet.has(key)) {
            permMismatch = true;
            break;
          }
        }
      }

      if (!isRolePermissionsMigrated(role)) {
        discrepancies.push({
          roleCode: role.code,
          issue: 'UNMIGRATED_ROLE',
          embeddedCount: embeddedPerms.length,
          legacyCount: legacyPerms.length,
        });
      } else if (!countMatch || permMismatch) {
        discrepancies.push({
          roleCode: role.code,
          issue: !countMatch ? 'COUNT_MISMATCH' : 'PERMISSION_CONTENT_MISMATCH',
          embeddedCount: embeddedPerms.length,
          legacyCount: legacyPerms.length,
        });
      } else {
        inSyncCount++;
        continue;
      }

      if (!options.dryRun) {
        await this.withSession(async (session) => {
          if (role.permissions && role.permissions.length > 0) {
            const recordsToInsert = role.permissions.map((p) => ({
              roleCode: role.code,
              permissionCode: p.permissionCode,
              scope: p.scope,
              scopes: p.scopes?.length ? p.scopes : [p.scope],
            }));
            if (session) {
              await this.rolePermissionModel.deleteMany({ roleCode: role.code }, { session });
              await this.rolePermissionModel.insertMany(recordsToInsert, { session });
            } else {
              await this.rolePermissionModel.deleteMany({ roleCode: role.code });
              await this.rolePermissionModel.insertMany(recordsToInsert);
            }
          }
          role.permissionsMigratedAt = new Date();
          if (session) {
            await role.save({ session });
          } else {
            await role.save();
          }
        });
        repairedCount++;
      }
    }

    this.logger?.log(
      `Role permissions reconciliation completed: total=${roles.length}, inSync=${inSyncCount}, drifted=${discrepancies.length}, repaired=${repairedCount}, dryRun=${Boolean(options.dryRun)}`,
    );

    return {
      totalRoles: roles.length,
      inSyncCount,
      driftedCount: discrepancies.length,
      repairedCount,
      authoritativeSource: 'EMBEDDED_ROLE_PERMISSIONS',
      discrepancies,
    };
  }

  async getUserEffectivePermissions(userId: string) {
    const user = await this.userModel.findById(userId).lean();
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }

    const role = await this.roleModel.findOne({ code: user.role }).lean();
    let permissions: RoleEmbeddedPermission[] = [];

    if (role && isRolePermissionsMigrated(role)) {
      permissions = role.permissions ?? [];
    } else {
      const legacyPerms = await this.rolePermissionModel.find({ roleCode: user.role }).lean();
      permissions = legacyPerms.map((p) => ({
        permissionCode: p.permissionCode,
        scope: (p.scopes?.[0] ?? p.scope ?? 'ALL') as RbacScope,
        scopes: (p.scopes?.length ? p.scopes : [p.scope ?? 'ALL']) as RbacScope[],
      }));
    }

    if (permissions.length === 0 && role && !role.permissionsConfigured) {
      const basePerms = ROLE_BASE_PERMISSIONS[user.role] ?? [];
      const defaultScope =
        (ROLE_DEFAULT_SCOPES[user.role] === 'PROGRAM' ? 'MAJOR' : ROLE_DEFAULT_SCOPES[user.role]) ||
        'ALL';
      permissions = basePerms.map((p) => ({
        permissionCode: p,
        scope: defaultScope as RbacScope,
        scopes: [defaultScope as RbacScope],
      }));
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
    for (const permissionCode of [
      ...(user.directPermissions ?? []),
      ...(user.permissionGrants ?? []),
    ]) {
      if (revokedPermissions.has(permissionCode)) {
        continue;
      }
      if (rolePermissionCodes.has(permissionCode)) {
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
        directPermissions: user.directPermissions ?? [],
        permissionGrants: user.permissionGrants ?? [],
        permissionRevocations: user.permissionRevocations ?? [],
      },
      role: role || { code: user.role, name: user.role },
      permissions: effectiveList,
    };
  }
}
