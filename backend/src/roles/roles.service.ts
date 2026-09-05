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
import {
  type RbacScope,
  ROLE_BASE_PERMISSIONS,
  ROLE_DEFAULT_SCOPES,
  SYSTEM_PERMISSIONS,
} from '../auth/rbac.types';
import { AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { PermissionDocument, PermissionEntity } from '../auth/schemas/permission.schema';
import { RoleDocument, RoleEntity } from '../auth/schemas/role.schema';
import {
  resolveEffectiveScopes,
  RolePermissionDocument,
  RolePermissionEntity,
} from '../auth/schemas/role-permission.schema';
import { CloneRoleDto } from './dto/clone-role.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto';

const ROLE_LEVEL_HIERARCHY: Record<string, RbacScope> = {
  ...ROLE_DEFAULT_SCOPES,
};

const SYSTEM_ROLE_METADATA: Record<string, { name: string; description: string }> = {
  SYSTEM_ADMINISTRATOR: {
    name: 'Quản trị viên hệ thống',
    description: 'Toàn quyền cấu hình, quản trị người dùng, vai trò và giám sát kỹ thuật hệ thống',
  },
  MAJOR_HEAD: {
    name: 'Chủ nhiệm ngành',
    description:
      'Quản lý toàn diện chương trình, tiêu chí, thẩm định và ra quyết định kết quả xét tuyển trong ngành',
  },
  FACULTY_ADMINISTRATOR: {
    name: 'Giáo vụ khoa',
    description:
      'Quản lý tài khoản, phân công phụ trách và theo dõi chương trình trong phạm vi khoa',
  },
  KSTN_PROGRAM_COORDINATOR: {
    name: 'Người phụ trách KSTN',
    description: 'Hỗ trợ thực thi chương trình, thẩm định minh chứng và chấm điểm theo phân công',
  },
  STUDENT: {
    name: 'Sinh viên',
    description: 'Khai báo thành tích, nộp hồ sơ xét tuyển và theo dõi kết quả chương trình KSTN',
  },
  ACADEMIC_AFFAIRS_REPRESENTATIVE: {
    name: 'Đại diện Phòng Đào tạo',
    description: 'Theo dõi, giám sát chương trình và báo cáo tuyển sinh toàn trường',
  },
  SCHOOL_LEADERSHIP: {
    name: 'Ban Giám hiệu',
    description: 'Xem báo cáo, phê duyệt chủ trương và giám sát toàn diện hệ thống',
  },
  FACULTY_LEADERSHIP_REPRESENTATIVE: {
    name: 'Ban Chủ nhiệm Khoa',
    description: 'Giám sát chương trình, tiến độ xét tuyển và báo cáo trong phạm vi khoa',
  },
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

    // Prune obsolete permissions not defined in SYSTEM_PERMISSIONS
    const validCodes = SYSTEM_PERMISSIONS.map((p) => p.code);
    await this.permissionModel.deleteMany({ code: { $nin: validCodes } });
    await this.rolePermissionModel.deleteMany({ permissionCode: { $nin: validCodes } });

    // Ensure default system roles exist with their canonical scopes, names, and descriptions
    for (const [code, defaultScope] of Object.entries(ROLE_DEFAULT_SCOPES)) {
      const meta = SYSTEM_ROLE_METADATA[code] ?? { name: code, description: `Vai trò ${code}` };
      const existing = await this.roleModel.findOne({ code });
      if (!existing) {
        await this.roleModel.create({
          code,
          name: meta.name,
          description: meta.description,
          isSystem: true,
          status: 'ACTIVE',
          scope: defaultScope,
        });
      } else {
        let changed = false;
        if (!existing.scope || existing.scope !== defaultScope) {
          existing.scope = defaultScope;
          changed = true;
        }
        if (!existing.name || existing.name === code) {
          existing.name = meta.name;
          changed = true;
        }
        if (
          !existing.description ||
          existing.description.startsWith('Vai trò mặc định hệ thống:')
        ) {
          existing.description = meta.description;
          changed = true;
        }
        if (changed) {
          await existing.save();
        }
      }
    }

    // Ensure canonical base permissions are seeded for system roles
    for (const [roleCode, permissions] of Object.entries(ROLE_BASE_PERMISSIONS)) {
      const roleScope = ROLE_DEFAULT_SCOPES[roleCode] ?? 'ALL';
      const existingCount = await this.rolePermissionModel.countDocuments({ roleCode });
      if (existingCount === 0) {
        const docs = permissions.map((permissionCode) => ({
          permissionCode,
          roleCode,
          scope: roleScope,
          scopes: [roleScope],
        }));
        await this.rolePermissionModel.insertMany(docs);
      }
    }
  }

  async listRoles(user?: AuthUser) {
    let roles = await this.roleModel.find().sort({ createdAt: 1 }).lean();

    if (user && !user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      const roleReadPerm = await this.rolePermissionModel
        .findOne({ roleCode: { $in: user.roleCodes }, permissionCode: 'ROLE_READ' })
        .lean()
        .exec();

      const effectiveScopes = roleReadPerm
        ? resolveEffectiveScopes(roleReadPerm)
        : ['FACULTY', 'MAJOR']; // default for managerial roles

      if (!effectiveScopes.includes('ALL')) {
        const allowedLevels = new Set<string>();
        if (effectiveScopes.includes('FACULTY')) {
          allowedLevels.add('FACULTY');
          allowedLevels.add('MAJOR');
          allowedLevels.add('OWN');
        } else if (effectiveScopes.includes('MAJOR')) {
          allowedLevels.add('MAJOR');
          allowedLevels.add('OWN');
        }

        roles = roles.filter((r) => {
          if (!r.isSystem) {
            return true;
          } // custom roles are manageable by permitted roles
          const level = ROLE_LEVEL_HIERARCHY[r.code] ?? 'ALL';
          return allowedLevels.has(level);
        });
      }
    }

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

    return roles.map((role) => ({
      ...role,
      userCount: countMap.get(role.code) || 0,
      permissionCount: permMap.get(role.code) || 0,
    }));
  }

  async getRoleByCode(code: string, user?: AuthUser) {
    const role = await this.roleModel.findOne({ code: code.toUpperCase() }).lean();
    if (!role) {
      throw new NotFoundException(`Không tìm thấy vai trò với mã: ${code}`);
    }

    if (user && !user.roleCodes.includes('SYSTEM_ADMINISTRATOR') && role.isSystem) {
      const roleReadPerm = await this.rolePermissionModel
        .findOne({ roleCode: { $in: user.roleCodes }, permissionCode: 'ROLE_READ' })
        .lean()
        .exec();

      const effectiveScopes = roleReadPerm
        ? resolveEffectiveScopes(roleReadPerm)
        : ['FACULTY', 'MAJOR'];

      if (!effectiveScopes.includes('ALL')) {
        const allowedLevels = new Set<string>();
        if (effectiveScopes.includes('FACULTY')) {
          allowedLevels.add('FACULTY');
          allowedLevels.add('MAJOR');
          allowedLevels.add('OWN');
        } else if (effectiveScopes.includes('MAJOR')) {
          allowedLevels.add('MAJOR');
          allowedLevels.add('OWN');
        }
        const level = ROLE_LEVEL_HIERARCHY[role.code] ?? 'ALL';
        if (!allowedLevels.has(level)) {
          throw new ForbiddenException('Bạn không có quyền xem thông tin vai trò này.');
        }
      }
    }

    const permissions = await this.rolePermissionModel.find({ roleCode: role.code }).lean();

    const userCount = await this.userModel.countDocuments({ role: role.code as any });
    const roleScope = role.scope ?? ROLE_DEFAULT_SCOPES[role.code] ?? 'ALL';

    return {
      ...role,
      scope: roleScope,
      userCount,
      permissions: permissions.map((p) => ({
        permissionCode: p.permissionCode,
        scope: p.scope ?? roleScope,
        scopes: p.scopes?.length ? p.scopes : [p.scope ?? roleScope],
      })),
    };
  }

  async createRole(dto: CreateRoleDto) {
    const code = dto.code.toUpperCase().trim();
    const existing = await this.roleModel.findOne({ code });
    if (existing) {
      throw new BadRequestException(`Mã vai trò '${code}' đã tồn tại.`);
    }

    const roleScope = dto.scope ?? 'ALL';
    const role = await this.roleModel.create({
      code,
      name: dto.name.trim(),
      description: dto.description?.trim() || '',
      isSystem: false,
      status: 'ACTIVE',
      scope: roleScope,
    });

    // Apply presets if provided
    const allPerms = await this.permissionModel.find().lean();
    const rolePermsToInsert: Array<{
      permissionCode: string;
      roleCode: string;
      scope: RbacScope;
    }> = [];

    if (dto.preset === 'VIEWER') {
      for (const p of allPerms.filter((item) => item.action === 'READ')) {
        rolePermsToInsert.push({ roleCode: code, permissionCode: p.code, scope: roleScope });
      }
    } else if (dto.preset === 'EDITOR') {
      for (const p of allPerms.filter((item) =>
        ['READ', 'CREATE', 'UPDATE'].includes(item.action),
      )) {
        rolePermsToInsert.push({ roleCode: code, permissionCode: p.code, scope: roleScope });
      }
    } else if (dto.preset === 'MANAGER') {
      for (const p of allPerms.filter((item) =>
        ['READ', 'CREATE', 'UPDATE', 'DELETE'].includes(item.action),
      )) {
        rolePermsToInsert.push({ roleCode: code, permissionCode: p.code, scope: roleScope });
      }
    } else if (dto.preset === 'FULL_ACCESS') {
      for (const p of allPerms) {
        rolePermsToInsert.push({ roleCode: code, permissionCode: p.code, scope: roleScope });
      }
    }

    if (rolePermsToInsert.length > 0) {
      await this.rolePermissionModel.insertMany(rolePermsToInsert);
    }

    return this.getRoleByCode(code);
  }

  async updateRole(code: string, dto: UpdateRoleDto, user?: AuthUser) {
    const targetCode = code.toUpperCase();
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
    if (dto.status !== undefined) {
      role.status = dto.status;
    }
    if (dto.scope !== undefined) {
      role.scope = dto.scope;
      await this.rolePermissionModel.updateMany(
        { roleCode: role.code },
        { $set: { scope: dto.scope, scopes: [dto.scope] } },
      );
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

    const sourceScope = (source as any).scope ?? 'ALL';
    await this.roleModel.create({
      code: newCode,
      name: dto.newName.trim(),
      description: dto.description?.trim() || `Nhân bản từ ${source.name}`,
      isSystem: false,
      status: 'ACTIVE',
      scope: sourceScope,
    });

    if (source.permissions.length > 0) {
      await this.rolePermissionModel.insertMany(
        source.permissions.map((p) => ({
          roleCode: newCode,
          permissionCode: p.permissionCode,
          scope: sourceScope,
          scopes: [sourceScope],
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

  async updateRolePermissions(code: string, dto: UpdateRolePermissionsDto, user?: AuthUser) {
    const targetCode = code.toUpperCase();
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

    const roleScope = role.scope ?? ROLE_DEFAULT_SCOPES[role.code] ?? 'ALL';
    const rawCodes: string[] =
      dto.permissionCodes ??
      dto.permissions?.map((p) => (typeof p === 'string' ? p : p.permissionCode)) ??
      [];
    const uniqueCodes = [...new Set(rawCodes.map((c) => c.trim().toUpperCase()))];

    if (uniqueCodes.length > 0) {
      await this.rolePermissionModel.insertMany(
        uniqueCodes.map((permCode) => ({
          roleCode: role.code,
          permissionCode: permCode,
          scope: roleScope,
          scopes: [roleScope],
        })),
      );
    }

    return this.getRoleByCode(role.code, user);
  }

  async getUserEffectivePermissions(userId: string) {
    const user = await this.userModel.findById(userId).lean();
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }

    const role = await this.roleModel.findOne({ code: user.role }).lean();
    const permissions = await this.rolePermissionModel.find({ roleCode: user.role }).lean();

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
