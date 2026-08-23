import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { SYSTEM_PERMISSIONS } from '../auth/rbac.types';
import { AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { PermissionDocument, PermissionEntity } from '../auth/schemas/permission.schema';
import {
  RolePermissionDocument,
  RolePermissionEntity,
} from '../auth/schemas/role-permission.schema';
import { RoleDocument, RoleEntity } from '../auth/schemas/role.schema';
import { CloneRoleDto } from './dto/clone-role.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto';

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

    // Auto-grant coordinator permissions to default managerial roles if not already present
    const managerialRoles = ['MAJOR_HEAD', 'FACULTY_ADMINISTRATOR', 'FACULTY_LEADERSHIP_REPRESENTATIVE'];
    const coordinatorPermissions = [
      { code: 'COORDINATOR_READ', scope: 'FACULTY' as const },
      { code: 'COORDINATOR_CREATE', scope: 'FACULTY' as const },
      { code: 'COORDINATOR_UPDATE', scope: 'FACULTY' as const },
      { code: 'COORDINATOR_DELETE', scope: 'FACULTY' as const },
    ];

    for (const roleCode of managerialRoles) {
      const existingRole = await this.roleModel.findOne({ code: roleCode });
      if (existingRole) {
        for (const perm of coordinatorPermissions) {
          if (roleCode === 'FACULTY_LEADERSHIP_REPRESENTATIVE' && perm.code !== 'COORDINATOR_READ') {
            continue;
          }
          await this.rolePermissionModel.updateOne(
            { permissionCode: perm.code, roleCode },
            { $setOnInsert: { permissionCode: perm.code, roleCode, scope: perm.scope } },
            { upsert: true },
          );
        }
      }
    }
  }

  async listRoles() {
    const roles = await this.roleModel.find().sort({ createdAt: 1 }).lean();
    const roleCodes = roles.map((r) => r.code);

    // Aggregate user counts per role
    const userCounts = await this.userModel.aggregate<{ _id: string; count: number }>([
      { $match: { role: { $in: roleCodes } } },
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>(
      userCounts.map((item) => [item._id, item.count]),
    );

    // Get permission count per role
    const rolePermissions = await this.rolePermissionModel.find({
      roleCode: { $in: roleCodes },
    }).lean();

    const permMap = new Map<string, number>();
    for (const rp of rolePermissions) {
      permMap.set(rp.roleCode, (permMap.get(rp.roleCode) || 0) + 1);
    }

    return roles.map((role) => ({
      ...role,
      userCount: countMap.get(role.code) || 0,
      permissionCount: permMap.get(role.code) || 0,
    }));
  }

  async getRoleByCode(code: string) {
    const role = await this.roleModel.findOne({ code: code.toUpperCase() }).lean();
    if (!role) {
      throw new NotFoundException(`Không tìm thấy vai trò với mã: ${code}`);
    }

    const permissions = await this.rolePermissionModel
      .find({ roleCode: role.code })
      .lean();

    const userCount = await this.userModel.countDocuments({ role: role.code as any });

    return {
      ...role,
      userCount,
      permissions: permissions.map((p) => ({
        permissionCode: p.permissionCode,
        scope: p.scope,
      })),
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
      isSystem: false,
      status: 'ACTIVE',
    });

    // Apply presets if provided
    const allPerms = await this.permissionModel.find().lean();
    const rolePermsToInsert: Array<{
      permissionCode: string;
      roleCode: string;
      scope: 'ALL' | 'FACULTY' | 'MAJOR' | 'OWN';
    }> = [];

    if (dto.preset === 'VIEWER') {
      for (const p of allPerms.filter((item) => item.action === 'READ')) {
        rolePermsToInsert.push({ roleCode: code, permissionCode: p.code, scope: 'ALL' });
      }
    } else if (dto.preset === 'EDITOR') {
      for (const p of allPerms.filter((item) =>
        ['READ', 'CREATE', 'UPDATE'].includes(item.action),
      )) {
        rolePermsToInsert.push({ roleCode: code, permissionCode: p.code, scope: 'ALL' });
      }
    } else if (dto.preset === 'MANAGER') {
      for (const p of allPerms.filter((item) =>
        ['READ', 'CREATE', 'UPDATE', 'DELETE'].includes(item.action),
      )) {
        rolePermsToInsert.push({ roleCode: code, permissionCode: p.code, scope: 'ALL' });
      }
    } else if (dto.preset === 'FULL_ACCESS') {
      for (const p of allPerms) {
        rolePermsToInsert.push({ roleCode: code, permissionCode: p.code, scope: 'ALL' });
      }
    }

    if (rolePermsToInsert.length > 0) {
      await this.rolePermissionModel.insertMany(rolePermsToInsert);
    }

    return this.getRoleByCode(code);
  }

  async updateRole(code: string, dto: UpdateRoleDto) {
    const role = await this.roleModel.findOne({ code: code.toUpperCase() });
    if (!role) {
      throw new NotFoundException(`Không tìm thấy vai trò với mã: ${code}`);
    }

    if (dto.name !== undefined) role.name = dto.name.trim();
    if (dto.description !== undefined) role.description = dto.description.trim();
    if (dto.status !== undefined) role.status = dto.status;

    await role.save();
    return this.getRoleByCode(code);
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
      isSystem: false,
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
    const role = await this.roleModel.findOne({ code: code.toUpperCase() });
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
    const permissions = await this.permissionModel.find().sort({ resource: 1, action: 1 }).lean();
    if (permissions.length === 0) {
      return SYSTEM_PERMISSIONS;
    }
    return permissions;
  }

  async updateRolePermissions(code: string, dto: UpdateRolePermissionsDto) {
    const role = await this.roleModel.findOne({ code: code.toUpperCase() });
    if (!role) {
      throw new NotFoundException(`Không tìm thấy vai trò với mã: ${code}`);
    }

    // Delete existing permissions for this role
    await this.rolePermissionModel.deleteMany({ roleCode: role.code });

    // Insert new permissions
    if (dto.permissions.length > 0) {
      await this.rolePermissionModel.insertMany(
        dto.permissions.map((p) => ({
          roleCode: role.code,
          permissionCode: p.permissionCode.toUpperCase(),
          scope: p.scope,
        })),
      );
    }

    return this.getRoleByCode(role.code);
  }

  async getUserEffectivePermissions(userId: string) {
    const user = await this.userModel.findById(userId).lean();
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }

    const role = await this.roleModel.findOne({ code: user.role }).lean();
    const permissions = await this.rolePermissionModel
      .find({ roleCode: user.role })
      .lean();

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
        programCodes: user.programCodes,
        status: user.status,
      },
      role: role || { code: user.role, name: user.role },
      permissions: effectiveList,
    };
  }
}
