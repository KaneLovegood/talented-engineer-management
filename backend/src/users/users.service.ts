import { randomBytes } from 'node:crypto';

import { forwardRef, Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { hash } from 'bcrypt';
import { type ClientSession, type Connection, type Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { type AuthUser, type AuthUserRecord, type RoleCode } from '../auth/auth.types';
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
import { ProgramsService } from '../programs/programs.service';
import { ScoringService } from '../scoring/scoring.service';
import { AddCoordinatorDto } from './dto/add-coordinator.dto';
import { AssignCoordinatorDelegationDto } from './dto/assign-coordinator-delegation.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListCoordinatorsQueryDto } from './dto/list-coordinators-query.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const ROLE_ASSIGNMENT_AUTHORITY: Record<RoleCode, number> = {
  SYSTEM_ADMINISTRATOR: 100,
  SCHOOL_LEADERSHIP: 80,
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 70,
  FACULTY_LEADERSHIP_REPRESENTATIVE: 60,
  FACULTY_ADMINISTRATOR: 50,
  MAJOR_HEAD: 40,
  KSTN_PROGRAM_COORDINATOR: 30,
  STUDENT: 0,
};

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
  ) {}

  private generateRandomPassword(): string {
    const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
    const specialChars = '!@#$%&*';
    const bytes = randomBytes(6);
    let rand = '';
    for (let i = 0; i < 4; i++) {
      rand += chars[bytes[i] % chars.length];
    }
    const special = specialChars[bytes[4] % specialChars.length];
    const num = (10 + (bytes[5] % 90)).toString();
    return `Kstn@${rand}${special}${num}`;
  }

  private escapeHtml(str?: string): string {
    return (str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private async sendUserWelcomeEmail(
    to: string,
    name: string,
    institutionalCode: string,
    password: string,
  ): Promise<void> {
    if (!to || !this.mailerService) {
      return;
    }
    try {
      await this.mailerService.sendMail({
        to,
        subject: 'Thông tin tài khoản hệ thống KSTN IUH',
        text: `Xin chào ${name},\n\nTài khoản của bạn đã được tạo thành công trên Hệ thống KSTN IUH.\n- Mã định danh: ${institutionalCode}\n- Email: ${to}\n- Mật khẩu khởi tạo: ${password}\n\nVui lòng đăng nhập và đổi mật khẩu trong lần đầu tiên sử dụng.`,
        html: `
<div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
  <h2 style="color: #1a428a; margin-top: 0;">Thông tin tài khoản KSTN IUH</h2>
  <p>Xin chào <strong>${this.escapeHtml(name)}</strong>,</p>
  <p>Tài khoản của bạn đã được tạo thành công trên <strong>Hệ thống Quản lý Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP.HCM</strong>.</p>
  <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
    <p style="margin: 4px 0;"><strong>Mã định danh:</strong> ${this.escapeHtml(institutionalCode)}</p>
    <p style="margin: 4px 0;"><strong>Email đăng nhập:</strong> ${this.escapeHtml(to)}</p>
    <p style="margin: 4px 0;"><strong>Mật khẩu khởi tạo:</strong> <code style="font-size: 16px; font-weight: bold; color: #1a428a; background: #e0e7ff; padding: 2px 8px; border-radius: 4px;">${this.escapeHtml(password)}</code></p>
  </div>
  <p style="color: #e11d48; font-size: 13px; font-weight: 600;">* Vui lòng đăng nhập và đổi lại mật khẩu trong lần đầu tiên sử dụng.</p>
  <p style="color: #64748b; font-size: 13px; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 12px;">Nếu bạn có thắc mắc, vui lòng liên hệ với Ban quản trị KSTN để được trợ giúp.</p>
</div>`,
      });
    } catch (error) {
      this.logger.warn(
        `Could not send welcome email to ${to}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async sendPasswordResetEmail(
    to: string,
    name: string,
    newPassword: string,
  ): Promise<void> {
    if (!to || !this.mailerService) {
      return;
    }
    try {
      await this.mailerService.sendMail({
        to,
        subject: 'Cấp lại mật khẩu - KSTN IUH',
        text: `Xin chào ${name},\n\nMật khẩu tài khoản KSTN của bạn vừa được cấp lại bởi Quản trị viên.\n- Email: ${to}\n- Mật khẩu mới: ${newPassword}\n\nVui lòng đăng nhập và đổi mật khẩu ngay để đảm bảo an toàn.`,
        html: `
<div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
  <h2 style="color: #1a428a; margin-top: 0;">Cấp lại mật khẩu KSTN IUH</h2>
  <p>Xin chào <strong>${this.escapeHtml(name)}</strong>,</p>
  <p>Mật khẩu tài khoản của bạn trên <strong>Hệ thống Quản lý Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP.HCM</strong> vừa được cấp lại bởi Quản trị viên.</p>
  <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
    <p style="margin: 4px 0;"><strong>Tài khoản:</strong> ${this.escapeHtml(to)}</p>
    <p style="margin: 4px 0;"><strong>Mật khẩu mới:</strong> <code style="font-size: 16px; font-weight: bold; color: #1a428a; background: #e0e7ff; padding: 2px 8px; border-radius: 4px;">${this.escapeHtml(newPassword)}</code></p>
  </div>
  <p style="color: #e11d48; font-size: 13px; font-weight: 600;">* Vui lòng đăng nhập và đổi lại mật khẩu ngay để đảm bảo an toàn thông tin.</p>
  <p style="color: #64748b; font-size: 13px; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 12px;">Nếu bạn không yêu cầu hành động này, vui lòng liên hệ ngay với Ban quản trị KSTN.</p>
</div>`,
      });
    } catch (error) {
      this.logger.warn(
        `Could not send password reset email to ${to}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async sendAccountLockedEmail(to: string, name: string): Promise<void> {
    if (!to || !this.mailerService) {
      return;
    }
    try {
      await this.mailerService.sendMail({
        to,
        subject: 'Thông báo khóa tài khoản - KSTN IUH',
        text: `Xin chào ${name},\n\nTài khoản KSTN của bạn đã bị khóa bởi Quản trị viên hệ thống. Tất cả các phiên đăng nhập hiện tại đã bị hủy bỏ ngay lập tức.\nNếu bạn có thắc mắc hoặc cần hỗ trợ, vui lòng liên hệ với Ban quản trị KSTN.`,
        html: `
<div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
  <h2 style="color: #dc2626; margin-top: 0;">Thông báo khóa tài khoản</h2>
  <p>Xin chào <strong>${this.escapeHtml(name)}</strong>,</p>
  <p>Tài khoản của bạn trên <strong>Hệ thống Quản lý Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP.HCM</strong> đã bị <strong style="color: #dc2626;">khóa</strong> bởi Quản trị viên.</p>
  <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 16px; margin: 20px 0;">
    <p style="margin: 4px 0; color: #991b1b;">Tất cả các phiên làm việc đang hoạt động của bạn đã bị chấm dứt và tài khoản tạm thời không thể đăng nhập vào hệ thống.</p>
  </div>
  <p style="color: #64748b; font-size: 13px; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 12px;">Nếu bạn cho rằng đây là sự nhầm lẫn, vui lòng liên hệ với Ban quản trị KSTN để được trợ giúp.</p>
</div>`,
      });
    } catch (error) {
      this.logger.warn(
        `Could not send account locked email to ${to}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async sendAccountUnlockedEmail(to: string, name: string): Promise<void> {
    if (!to || !this.mailerService) {
      return;
    }
    try {
      await this.mailerService.sendMail({
        to,
        subject: 'Thông báo mở khóa tài khoản - KSTN IUH',
        text: `Xin chào ${name},\n\nTài khoản KSTN của bạn đã được mở khóa bởi Quản trị viên hệ thống. Bạn hiện có thể đăng nhập và tiếp tục sử dụng hệ thống bình thường.`,
        html: `
<div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
  <h2 style="color: #16a34a; margin-top: 0;">Thông báo mở khóa tài khoản</h2>
  <p>Xin chào <strong>${this.escapeHtml(name)}</strong>,</p>
  <p>Tài khoản của bạn trên <strong>Hệ thống Quản lý Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP.HCM</strong> đã được <strong style="color: #16a34a;">mở khóa</strong> bởi Quản trị viên.</p>
  <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 16px; margin: 20px 0;">
    <p style="margin: 4px 0; color: #166534;">Bạn hiện đã có thể đăng nhập và sử dụng hệ thống bình thường.</p>
  </div>
  <p style="color: #64748b; font-size: 13px; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 12px;">Nếu bạn gặp khó khăn khi đăng nhập, vui lòng liên hệ với Ban quản trị KSTN để được trợ giúp.</p>
</div>`,
      });
    } catch (error) {
      this.logger.warn(
        `Could not send account unlocked email to ${to}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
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

        // 1. Resolve all faculties the user belongs to (directly or via their majors)
        const userFaculties = new Set<string>(user.facultyCodes ?? []);
        if (user.majorCodes?.length) {
          const facultyCodesFromMajors = await this.programsService.findFacultyCodesByMajorCodes(
            user.majorCodes,
          );
          facultyCodesFromMajors.forEach((fc) => userFaculties.add(fc));
        }
        const facultyList = Array.from(userFaculties);

        // 2. If FACULTY scope: match users by facultyCodes OR any major belonging to this faculty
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

    return this.sanitizeUser(record);
  }

  listAssignablePermissions() {
    return SYSTEM_PERMISSIONS.filter((permission) => permission.resource !== 'ACHIEVEMENT');
  }

  async createUser(user: AuthUser, dto: CreateUserDto): Promise<UserResponse> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

    if (!isSystemAdmin) {
      this.assertNonSystemRoleAssignment(dto.role);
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

    const plainPassword = dto.password?.trim() || this.generateRandomPassword();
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

    await this.sendUserWelcomeEmail(
      record.email,
      record.name,
      record.institutionalCode,
      plainPassword,
    );

    return this.sanitizeUser(record);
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
    if (!isSystemAdmin) {
      if (existing.role === 'SYSTEM_ADMINISTRATOR') {
        throw new ForbiddenDomainError(
          ErrorCode.PERMISSION_DENIED,
          'Chỉ Quản trị viên hệ thống mới có thể cập nhật tài khoản quản trị viên hệ thống.',
        );
      }
      if (dto.role !== undefined && dto.role !== existing.role) {
        this.assertRoleAssignmentAllowed(user, existing.role ?? 'STUDENT', dto.role);
      }
      this.assertPermissionOverridesAllowed(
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
      await this.sendAccountLockedEmail(updated.email, updated.name);
    } else if (isUnlocking) {
      if (this.tokenBlacklistService) {
        await this.tokenBlacklistService.unblacklistUser(id);
      }
      await this.sendAccountUnlockedEmail(updated.email, updated.name);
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

    const newPassword = this.generateRandomPassword();
    const passwordHash = await hash(newPassword, BCRYPT_COST);

    await this.usersRepository.updateUser(id, { passwordHash });

    if (this.authSessionsRepository) {
      await this.authSessionsRepository.revokeAllForUser(id);
    }
    if (this.tokenBlacklistService) {
      await this.tokenBlacklistService.blacklistUser(id);
    }

    await this.sendPasswordResetEmail(existing.email, existing.name, newPassword);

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
  async listCoordinatorsForMajorHead(
    user: AuthUser,
    query?: ListCoordinatorsQueryDto,
  ): Promise<CoordinatorDelegationResponse[] | PaginatedCoordinatorResponse> {
    const isAllScope = await this.hasAllScope(user, 'COORDINATOR_READ');

    const filter: Record<string, unknown> = { role: 'KSTN_PROGRAM_COORDINATOR' };
    const andConditions: Array<Record<string, unknown>> = [];

    if (!isAllScope) {
      const orConditions: Array<Record<string, unknown>> = [];
      if (user.majorCodes.length) {
        orConditions.push({ majorCodes: { $in: user.majorCodes } });
      }
      if (user.facultyCodes.length) {
        orConditions.push({ facultyCodes: { $in: user.facultyCodes } });
      }
      if (orConditions.length) {
        andConditions.push({ $or: orConditions });
      }
    }

    if (query?.majorCode?.trim()) {
      andConditions.push({ majorCodes: query.majorCode.trim().toUpperCase() });
    }

    if (query?.search?.trim()) {
      const search = query.search.trim();
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      andConditions.push({
        $or: [{ name: regex }, { institutionalCode: regex }, { institutionalEmail: regex }],
      });
    }

    if (andConditions.length) {
      filter.$and = andConditions;
    }

    const isPaginated = query?.page !== undefined;
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 10;
    const skip = (page - 1) * limit;

    const { coordinators, total } = await this.usersRepository.findCoordinators(
      filter,
      isPaginated ? { limit, skip } : undefined,
    );

    if (!coordinators.length) {
      if (isPaginated) {
        const totalPages = Math.ceil(total / limit);
        return {
          items: [],
          pagination: {
            page,
            limit,
            total,
            totalPages,
            hasNextPage: false,
            hasPreviousPage: false,
          },
        };
      }
      return [];
    }

    const coordinatorIds = coordinators.map((c) => c.id);
    const allProgramIds = [...new Set(coordinators.flatMap((c) => c.programIds ?? []))];

    const [programs, delegatedRuleSets] = await Promise.all([
      allProgramIds.length
        ? this.programsService.findProgramsByIds(allProgramIds)
        : Promise.resolve([] as Array<{ _id: string; code: string; name: string }>),
      this.scoringService.findActiveRuleSetsForCoordinators(coordinatorIds),
    ]);

    const programById = new Map<string, { code: string; name: string }>();
    for (const p of programs) {
      programById.set(p._id.toString(), { code: p.code, name: p.name || p.code });
    }

    const mapped = coordinators.map((coordinator) => {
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
          entryCohortCode: rs.entryCohortCode,
        }));

      return {
        ...this.sanitizeUser(coordinator),
        assignedPrograms,
        delegatedRuleSets: coordinatorRuleSets,
      };
    });

    if (isPaginated) {
      const totalPages = Math.ceil(total / limit);
      return {
        items: mapped,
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

    return mapped;
  }

  async assignCoordinatorDelegation(
    user: AuthUser,
    coordinatorId: string,
    dto: AssignCoordinatorDelegationDto,
  ): Promise<CoordinatorDelegationResponse> {
    const isAllScope = await this.hasAllScope(user, 'COORDINATOR_UPDATE');

    const coordinator = await this.usersRepository.findById(coordinatorId);
    if (!coordinator || coordinator.role !== 'KSTN_PROGRAM_COORDINATOR') {
      throw new NotFoundDomainError(
        ErrorCode.USER_NOT_FOUND,
        'Không tìm thấy tài khoản người phụ trách.',
      );
    }

    if (!isAllScope) {
      const inMajor = coordinator.majorCodes?.some((code) => user.majorCodes.includes(code));
      const inFaculty = coordinator.facultyCodes?.some((code) => user.facultyCodes.includes(code));
      if (!inMajor && !inFaculty) {
        throw new ForbiddenDomainError(
          ErrorCode.PERMISSION_DENIED,
          'Người phụ trách này không thuộc phạm vi ngành/khoa do bạn quản lý.',
        );
      }
    }

    let nextProgramIds = coordinator.programIds ?? [];
    if (dto.programIds !== undefined) {
      const normalizedProgramIds = dto.programIds.map((id) => id.trim());
      if (!isAllScope) {
        const programIdsInScope = await this.programsService.findProgramIdsInScope(
          user.facultyCodes,
          user.majorCodes,
        );
        const allowedProgramIds = new Set(programIdsInScope);

        for (const id of normalizedProgramIds) {
          if (!allowedProgramIds.has(id)) {
            throw new ValidationDomainError(
              ErrorCode.PROGRAM_SCOPE_VIOLATION,
              `Chương trình ${id} không thuộc phạm vi do bạn quản lý.`,
            );
          }
        }

        // Retain programs outside this scope that coordinator already had
        const outsidePrograms = (coordinator.programIds ?? []).filter(
          (id) => !allowedProgramIds.has(id),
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
          await this.scoringService.syncCoordinatorRuleSets(
            coordinatorId,
            dto.scoringRuleSetIds,
            user,
            isAllScope,
            session,
          );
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
      throw new ConflictDomainError(
        ErrorCode.INTERNAL_ERROR,
        'Không thể tải lại thông tin người phụ trách vừa cập nhật.',
      );
    }
    return updated;
  }

  async addCoordinator(
    user: AuthUser,
    dto: AddCoordinatorDto,
  ): Promise<CoordinatorDelegationResponse> {
    const isAllScope = await this.hasAllScope(user, 'COORDINATOR_CREATE');
    await this.assertProgramIdsExist(
      dto.programIds,
      isAllScope ? undefined : user.majorCodes.length ? user.majorCodes : undefined,
    );

    let coordinatorId: string;

    if (dto.userId) {
      const existingUser = await this.usersRepository.findById(dto.userId);
      if (!existingUser) {
        throw new NotFoundDomainError(
          ErrorCode.USER_NOT_FOUND,
          'Không tìm thấy tài khoản người dùng được chọn.',
        );
      }
      coordinatorId = existingUser.id;
      // Upgrade role to KSTN_PROGRAM_COORDINATOR if not already
      await this.authUserModel.updateOne(
        { _id: coordinatorId },
        { $set: { role: 'KSTN_PROGRAM_COORDINATOR' } },
      );
    } else {
      // Canonical `institutionalEmail` wins; legacy `email` kept for backward compatibility.
      const coordinatorEmail = dto.institutionalEmail?.trim() || dto.email?.trim() || '';
      if (!dto.name?.trim() || !dto.institutionalCode?.trim() || !coordinatorEmail) {
        throw new ValidationDomainError(
          ErrorCode.VALIDATION_FAILED,
          'Vui lòng cung cấp đầy đủ thông tin: Họ tên, Mã định danh và Email.',
        );
      }
      if (!dto.password?.trim()) {
        throw new ValidationDomainError(
          ErrorCode.VALIDATION_FAILED,
          'Vui lòng đặt mật khẩu khởi tạo riêng cho tài khoản người phụ trách.',
        );
      }
      const existingCode = await this.usersRepository.findByIdentifier(
        dto.institutionalCode.trim(),
      );
      if (existingCode) {
        throw new ConflictDomainError(
          ErrorCode.USER_ALREADY_EXISTS,
          `Mã định danh hoặc email '${dto.institutionalCode}' đã được sử dụng.`,
        );
      }
      const existingEmail = await this.usersRepository.findByIdentifier(coordinatorEmail);
      if (existingEmail) {
        throw new ConflictDomainError(
          ErrorCode.USER_ALREADY_EXISTS,
          `Email hoặc mã định danh '${coordinatorEmail}' đã được sử dụng.`,
        );
      }
      const passwordHash = await hash(dto.password.trim(), BCRYPT_COST);
      const createdUser = await this.usersRepository.createUser({
        institutionalCode: dto.institutionalCode.trim().toUpperCase(),
        institutionalEmail: coordinatorEmail.toLowerCase(),
        name: dto.name.trim(),
        passwordHash,
        role: 'KSTN_PROGRAM_COORDINATOR',
        facultyCodes: dto.facultyCodes ?? (isAllScope ? [] : user.facultyCodes),
        majorCodes: dto.majorCodes ?? (isAllScope ? [] : user.majorCodes),
        programIds: [],
        status: 'ACTIVE',
      });
      coordinatorId = createdUser.id;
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
    const isAllScope = await this.hasAllScope(user, 'COORDINATOR_DELETE');

    const coordinator = await this.usersRepository.findById(coordinatorId);
    if (!coordinator) {
      throw new NotFoundDomainError(
        ErrorCode.USER_NOT_FOUND,
        'Không tìm thấy tài khoản người phụ trách.',
      );
    }

    if (!isAllScope) {
      const inMajor = coordinator.majorCodes?.some((code) => user.majorCodes.includes(code));
      const inFaculty = coordinator.facultyCodes?.some((code) => user.facultyCodes.includes(code));
      if (!inMajor && !inFaculty) {
        throw new ForbiddenDomainError(
          ErrorCode.PERMISSION_DENIED,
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
        await this.scoringService.removeCoordinatorFromAllRuleSets(coordinatorId, session);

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
    const canManage =
      user.permissions?.some((p) =>
        [
          'COORDINATOR_READ',
          'COORDINATOR_CREATE',
          'COORDINATOR_UPDATE',
          'USER_READ',
          'USER_CREATE',
        ].includes(p),
      ) ?? false;

    if (!canManage && !user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      throw new ForbiddenDomainError(
        ErrorCode.FORBIDDEN_ACTION,
        'Bạn không có quyền truy cập tùy chọn này.',
      );
    }

    const isAllScope =
      (await this.hasAllScope(user, 'COORDINATOR_READ')) ||
      (await this.hasAllScope(user, 'COORDINATOR_CREATE')) ||
      (await this.hasAllScope(user, 'USER_READ'));

    const [faculties, majors, programs, ruleSets, availableUsers] = await Promise.all([
      this.programsService.findFacultiesForCoordinator(isAllScope, user.facultyCodes),
      this.programsService.findMajorsForCoordinator(isAllScope, user.facultyCodes, user.majorCodes),
      this.programsService.findProgramsForCoordinatorOptions(
        isAllScope,
        user.facultyCodes,
        user.majorCodes,
      ),
      this.scoringService.findRuleSetsForCoordinatorOptions(
        isAllScope,
        user.facultyCodes,
        user.majorCodes,
        user.id,
      ),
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
          ...(!isAllScope
            ? {
                $or: [
                  ...(user.facultyCodes.length
                    ? [{ facultyCodes: { $in: user.facultyCodes } }]
                    : []),
                  ...(user.majorCodes.length ? [{ majorCodes: { $in: user.majorCodes } }] : []),
                ],
              }
            : {}),
        })
        .select({
          _id: 1,
          name: 1,
          institutionalCode: 1,
          institutionalEmail: 1,
          majorCodes: 1,
          facultyCodes: 1,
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
        entryCohortCode: rs.entryCohortCode,
      })),
    };
  }

  private sanitizeUser(user: AuthUserRecord): UserResponse {
    return {
      createdAt: user.createdAt ?? new Date().toISOString(),
      permissionGrants: user.permissionGrants ?? [],
      permissionRevocations: user.permissionRevocations ?? [],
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
      throw new ForbiddenDomainError(
        ErrorCode.FORBIDDEN_ACTION,
        'Chỉ Quản trị viên hệ thống có quyền thực hiện thao tác này.',
      );
    }
  }

  private assertNonSystemRoleAssignment(role: string): void {
    if (role !== 'STUDENT') {
      throw new ForbiddenDomainError(
        ErrorCode.PERMISSION_DENIED,
        'Chỉ Quản trị viên hệ thống mới có thể tạo tài khoản với vai trò nhân sự hoặc quản trị.',
      );
    }
  }

  private assertRoleAssignmentAllowed(
    user: AuthUser,
    currentRole: string,
    nextRole: RoleCode,
  ): void {
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return;
    }

    const actorAuthority = user.roleCodes.reduce(
      (highest, roleCode) => Math.max(highest, ROLE_ASSIGNMENT_AUTHORITY[roleCode] ?? -1),
      -1,
    );
    const currentAuthority = ROLE_ASSIGNMENT_AUTHORITY[currentRole as RoleCode] ?? 101;
    const nextAuthority = ROLE_ASSIGNMENT_AUTHORITY[nextRole];

    if (
      nextRole === 'SYSTEM_ADMINISTRATOR' ||
      nextRole === 'STUDENT' ||
      actorAuthority <= currentAuthority ||
      actorAuthority <= nextAuthority
    ) {
      throw new ForbiddenDomainError(
        ErrorCode.PERMISSION_DENIED,
        'Bạn chỉ có thể phân công vai trò nhân sự cấp dưới trong phạm vi khoa/ngành được quản lý.',
      );
    }
  }

  private assertPermissionOverridesAllowed(
    user: AuthUser,
    targetRole: string,
    grants: string[] | undefined,
    revocations: string[] | undefined,
    existingGrants: string[],
  ): void {
    if (
      (grants === undefined && revocations === undefined) ||
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR')
    ) {
      return;
    }

    const ownPermissions = new Set(user.permissions ?? []);
    const knownPermissions = new Set(SYSTEM_PERMISSIONS.map((permission) => permission.code));
    const existing = new Set(existingGrants);
    const actorAuthority = user.roleCodes.reduce(
      (highest, roleCode) => Math.max(highest, ROLE_ASSIGNMENT_AUTHORITY[roleCode] ?? -1),
      -1,
    );
    const targetAuthority = ROLE_ASSIGNMENT_AUTHORITY[targetRole as RoleCode] ?? 101;
    if (targetAuthority > actorAuthority) {
      throw new ForbiddenDomainError(
        ErrorCode.PERMISSION_DENIED,
        'Bạn chỉ có thể phân bổ quyền trong phạm vi vai trò của chính mình hoặc thấp hơn.',
      );
    }

    const requestedGrants = grants ?? [...existing];
    const hasInvalidGrant = requestedGrants.some(
      (permission) =>
        !knownPermissions.has(permission) ||
        (!ownPermissions.has(permission) && !existing.has(permission)),
    );
    const hasInvalidRevocation = (revocations ?? []).some(
      (permission) => !knownPermissions.has(permission),
    );
    if (hasInvalidGrant || hasInvalidRevocation) {
      throw new ForbiddenDomainError(
        ErrorCode.PERMISSION_DENIED,
        'Quyền ghi đè không hợp lệ hoặc bạn không được phép gán quyền này.',
      );
    }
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

  async searchShareUsers(
    _user: AuthUser,
    q?: string,
  ): Promise<{
    items: Array<{
      id: string;
      institutionalCode: string;
      name: string;
      email: string;
      role: string;
    }>;
  }> {
    const trimmed = (q || '').trim();
    if (!trimmed) {
      return { items: [] };
    }

    const regex = new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    const users = await this.authUserModel
      .find({
        role: { $in: ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'] },
        $or: [{ name: regex }, { institutionalCode: regex }, { institutionalEmail: regex }],
      })
      .select({
        _id: 1,
        name: 1,
        institutionalCode: 1,
        institutionalEmail: 1,
        role: 1,
      })
      .limit(15)
      .lean()
      .exec();

    return {
      items: users.map((u) => ({
        id: u._id.toString(),
        institutionalCode: u.institutionalCode,
        name: u.name,
        email: u.institutionalEmail,
        role: u.role,
      })),
    };
  }
}
