import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { type AuthUser } from '../auth/auth.types';
import { ROLE_BASE_PERMISSIONS, ROLE_DEFAULT_SCOPES, SYSTEM_PERMISSIONS } from '../auth/rbac.types';
import { AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { PermissionDocument, PermissionEntity } from '../auth/schemas/permission.schema';
import { RoleDocument, RoleEntity } from '../auth/schemas/role.schema';
import {
  RolePermissionDocument,
  RolePermissionEntity,
} from '../auth/schemas/role-permission.schema';
import { CloneRoleDto } from './dto/clone-role.dto';
import { CreateRoleDto } from './dto/create-role.dto';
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
  constructor(
    @InjectModel(RoleEntity.name)
    private readonly roleModel: Model<RoleDocument>,
    @InjectModel(PermissionEntity.name)
    private readonly permissionModel: Model<PermissionDocument>,
    @InjectModel(RolePermissionEntity.name)
    private readonly rolePermissionModel: Model<RolePermissionDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly userModel: Model<AuthUserDocument>,
  ) {}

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

    // Clean up obsolete permissions not present in SYSTEM_PERMISSIONS
    const validCodes = SYSTEM_PERMISSIONS.map((p) => p.code);
    await this.permissionModel.deleteMany({ code: { $nin: validCodes } });
    await this.rolePermissionModel.deleteMany({ permissionCode: { $nin: validCodes } });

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
      if (existingRole && !existingRole.permissionsConfigured) {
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
                scope,
                scopes: [scope],
              },
            },
            { upsert: true },
          );
        }
      }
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

    // Aggregate user counts per role
    const userCounts = await this.userModel.aggregate<{ _id: string; count: number }>([
      { $match: { role: { $in: roleCodes } } },
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>(userCounts.map((item) => [item._id, item.count]));

    // Get permission count per role
    const rolePermissions = await this.rolePermissionModel
      .find({
        roleCode: { $in: roleCodes },
      })
      .lean();

    const permMap = new Map<string, number>();
    for (const rp of rolePermissions) {
      permMap.set(rp.roleCode, (permMap.get(rp.roleCode) || 0) + 1);
    }

    return roles.map((role) => {
      let permissionCount = permMap.get(role.code) || 0;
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

  async getRoleByCode(code: string, user?: AuthUser) {
    const targetCode = code.toUpperCase();
    if (targetCode === 'SYSTEM_ADMINISTRATOR' || targetCode === 'STUDENT') {
      throw new ForbiddenException('Không được phép xem hoặc chỉnh sửa vai trò này.');
    }

    const role = await this.roleModel.findOne({ code: targetCode }).lean();
    if (!role) {
      throw new NotFoundException(`Không tìm thấy vai trò với mã: ${code}`);
    }

    const permissions = await this.rolePermissionModel.find({ roleCode: role.code }).lean();

    let effectivePermissions = permissions.map((p) => ({
      permissionCode: p.permissionCode,
      scope: p.scope,
      scopes: p.scopes?.length ? p.scopes : [p.scope],
    }));

    if (effectivePermissions.length === 0 && !role.permissionsConfigured) {
      const basePerms = ROLE_BASE_PERMISSIONS[role.code] ?? [];
      const defaultScope =
        (ROLE_DEFAULT_SCOPES[role.code] === 'PROGRAM' ? 'MAJOR' : ROLE_DEFAULT_SCOPES[role.code]) ||
        'ALL';
      effectivePermissions = basePerms.map((p) => ({
        permissionCode: p,
        scope: defaultScope as any,
        scopes: [defaultScope as any],
      }));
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

    const role = await this.roleModel.create({
      code,
      name: dto.name.trim(),
      description: dto.description?.trim() || '',
      scopeType: dto.scopeType || 'ALL',
      isSystem: false,
      permissionsConfigured: true,
      status: 'ACTIVE',
    });

    // Apply presets if provided
    const allPerms = await this.permissionModel.find().lean();
    const rolePermsToInsert: Array<{
      permissionCode: string;
      roleCode: string;
      scope: 'ALL' | 'FACULTY' | 'MAJOR' | 'OWN';
    }> = [];

    const defaultPermScope = (dto.scopeType === 'PROGRAM' ? 'MAJOR' : dto.scopeType) || 'ALL';

    if (dto.preset === 'VIEWER') {
      for (const p of allPerms.filter((item) => item.action === 'READ')) {
        rolePermsToInsert.push({ roleCode: code, permissionCode: p.code, scope: defaultPermScope });
      }
    } else if (dto.preset === 'EDITOR') {
      for (const p of allPerms.filter((item) =>
        ['READ', 'CREATE', 'UPDATE'].includes(item.action),
      )) {
        rolePermsToInsert.push({ roleCode: code, permissionCode: p.code, scope: defaultPermScope });
      }
    } else if (dto.preset === 'MANAGER') {
      for (const p of allPerms.filter((item) =>
        ['READ', 'CREATE', 'UPDATE', 'DELETE'].includes(item.action),
      )) {
        rolePermsToInsert.push({ roleCode: code, permissionCode: p.code, scope: defaultPermScope });
      }
    } else if (dto.preset === 'FULL_ACCESS') {
      for (const p of allPerms) {
        rolePermsToInsert.push({ roleCode: code, permissionCode: p.code, scope: defaultPermScope });
      }
    }

    if (rolePermsToInsert.length > 0) {
      await this.rolePermissionModel.insertMany(rolePermsToInsert);
    }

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

    await this.roleModel.create({
      code: newCode,
      name: dto.newName.trim(),
      description: dto.description?.trim() || `Nhân bản từ ${source.name}`,
      scopeType: (source as any).scopeType || 'ALL',
      isSystem: false,
      permissionsConfigured: true,
      status: 'ACTIVE',
    });

    if (source.permissions.length > 0) {
      await this.rolePermissionModel.insertMany(
        source.permissions.map((p) => ({
          roleCode: newCode,
          permissionCode: p.permissionCode,
          scope: p.scope,
        })),
      );
    }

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

    await this.rolePermissionModel.deleteMany({ roleCode: role.code });
    await this.roleModel.deleteOne({ _id: role._id });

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

    // Delete existing permissions for this role
    await this.rolePermissionModel.deleteMany({ roleCode: role.code });

    // Insert new permissions — persisting both scope (single fallback) and scopes (multi)
    if (dto.permissions.length > 0) {
      await this.rolePermissionModel.insertMany(
        dto.permissions.map((p) => {
          const effectiveScopes = p.scopes?.length ? p.scopes : [p.scope];
          // scope (single) = the most permissive scope in the set for backward compat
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
        }),
      );
    }

    role.permissionsConfigured = true;
    await role.save();

    return this.getRoleByCode(role.code, user);
  }

  async getUserEffectivePermissions(userId: string) {
    const user = await this.userModel.findById(userId).lean();
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }

    const role = await this.roleModel.findOne({ code: user.role }).lean();
    let permissions = await this.rolePermissionModel.find({ roleCode: user.role }).lean();

    if (permissions.length === 0 && role && !role.permissionsConfigured) {
      const basePerms = ROLE_BASE_PERMISSIONS[user.role] ?? [];
      const defaultScope =
        (ROLE_DEFAULT_SCOPES[user.role] === 'PROGRAM' ? 'MAJOR' : ROLE_DEFAULT_SCOPES[user.role]) ||
        'ALL';
      permissions = basePerms.map(
        (p) =>
          ({
            permissionCode: p,
            roleCode: user.role,
            scope: defaultScope as any,
            scopes: [defaultScope as any],
          }) as any,
      );
    }

    const allPerms = await this.permissionModel.find().lean();
    const permDetailMap = new Map(allPerms.map((p) => [p.code, p]));

    const effectiveList = permissions.map((rp) => {
      const def = permDetailMap.get(rp.permissionCode);
      return {
        permissionCode: rp.permissionCode,
        resource: def?.resource || rp.permissionCode.split('_')[0],
        action: def?.action || rp.permissionCode.split('_')[1],
        name: def?.name || rp.permissionCode,
        description: def?.description || '',
        scope: rp.scope,
      };
    });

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
      },
      role: role || { code: user.role, name: user.role },
      permissions: effectiveList,
    };
  }
}
