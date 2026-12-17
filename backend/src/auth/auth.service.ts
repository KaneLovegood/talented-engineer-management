import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';

import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { compare, hash } from 'bcrypt';
import type { CookieOptions, Response } from 'express';
import type { Model } from 'mongoose';

import { MinioStorageService } from '../storage/minio-storage.service';
import { SystemConfigService } from '../system-config/system-config.service';
import { ConcurrentRefreshException } from './auth.errors';
import {
  type AuthUser,
  type AuthUserRecord,
  isRoleCode,
  isSystemRoleCode,
  type JwtPayload,
  type RoleCode,
  type UploadedAvatarFile,
} from './auth.types';
import { resolveUserAvatarStream, uploadUserAvatarAsset } from './auth-avatar.helper';
import type { ChangePasswordDto } from './dto/change-password.dto';
import type { LoginDto } from './dto/login.dto';
import { LoginAttemptsService } from './login-attempts.service';
import { ROLE_BASE_PERMISSIONS } from './rbac.types';
import { AuthSessionsRepository } from './repositories/auth-sessions.repository';
import { UsersRepository } from './repositories/users.repository';
import { RoleDocument, RoleEntity } from './schemas/role.schema';
import { TokenBlacklistService } from './token-blacklist.service';

const ACCESS_COOKIE = 'access_token';
const REFRESH_COOKIE = 'refresh_token';
const REFRESH_COOKIE_PATH = '/api/auth';
const LEGACY_REFRESH_COOKIE_PATH = '/api/auth/refresh-token';
const AUTH_VERSION = 1;
const DUMMY_PASSWORD_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.7dWNFOg3M.pXJ4F0vvf7Ux24s0CWR9i';

interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly authSessionsRepository: AuthSessionsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly loginAttemptsService: LoginAttemptsService,
    @InjectModel(RoleEntity.name)
    private readonly roleModel: Model<RoleDocument>,
    private readonly minioStorageService: MinioStorageService,
    @Optional()
    private readonly tokenBlacklistService?: TokenBlacklistService,
    @Optional()
    private readonly systemConfigService?: SystemConfigService,
  ) {}

  async isStudentMaintenanceBlocked(): Promise<boolean> {
    if (!this.systemConfigService) {
      return false;
    }
    const config = await this.systemConfigService.getPublicConfig();
    return Boolean(config?.maintenanceMode);
  }

  async login(dto: LoginDto, response: Response): Promise<{ user: AuthUser }> {
    await this.loginAttemptsService.assertAllowed(dto.identifier);
    const record = await this.usersRepository.findByIdentifier(dto.identifier);
    const passwordMatches = await this.passwordMatches(
      dto.password,
      record?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );

    if (!record || !passwordMatches) {
      await this.loginAttemptsService.recordFailure(dto.identifier);
      throw new UnauthorizedException('Thông tin đăng nhập không chính xác.');
    }

    if (record.status === 'DISABLED') {
      throw new UnauthorizedException(
        'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.',
      );
    }

    if (record.status !== 'ACTIVE') {
      await this.loginAttemptsService.recordFailure(dto.identifier);
      throw new UnauthorizedException('Thông tin đăng nhập không chính xác.');
    }

    const primaryRole = this.resolveRole(record.role);
    if (!isSystemRoleCode(primaryRole)) {
      const activeCustomRole = await this.roleModel
        .findOne({ code: primaryRole, status: 'ACTIVE' })
        .lean();
      if (!activeCustomRole) {
        throw new UnauthorizedException(
          'Vai trò của tài khoản hiện đang ngừng hoạt động hoặc không tồn tại.',
        );
      }
    }

    if (primaryRole === 'STUDENT' && (await this.isStudentMaintenanceBlocked())) {
      throw new ServiceUnavailableException({
        code: 'SYSTEM_MAINTENANCE',
        message:
          'Hệ thống hiện đang bảo trì dành cho sinh viên. Quản trị viên và cán bộ hội đồng vẫn có thể đăng nhập bình thường.',
      });
    }

    const permissions = await this.resolvePermissions(record);
    const user = this.sanitizeUser(record, permissions);
    await this.loginAttemptsService.clear(dto.identifier);

    if (this.tokenBlacklistService) {
      await this.tokenBlacklistService.unblacklistUser(record.id);
    }

    await this.createSession(user, response);
    return { user };
  }

  async refresh(refreshToken: string | undefined, response: Response): Promise<{ user: AuthUser }> {
    if (!refreshToken) {
      throw new UnauthorizedException('Thiếu refresh token.');
    }

    const payload = await this.verifyToken(refreshToken, 'refresh');
    if (!(await this.authSessionsRepository.isActive(payload.sessionId, payload.sub))) {
      throw new UnauthorizedException('Phiên đăng nhập không còn hợp lệ.');
    }

    const user = await this.loadTokenDatabaseUser(payload);
    if (user.roleCodes.includes('STUDENT') && (await this.isStudentMaintenanceBlocked())) {
      throw new ServiceUnavailableException({
        code: 'SYSTEM_MAINTENANCE',
        message: 'Hệ thống hiện đang bảo trì dành cho sinh viên. Vui lòng quay lại sau.',
      });
    }
    const tokens = await this.createTokens(user, payload.sessionId);
    const rotationResult = await this.authSessionsRepository.rotate(
      payload.sessionId,
      user.id,
      refreshToken,
      tokens.refreshToken,
      this.refreshTokenExpiresAt(),
    );

    if (rotationResult === 'concurrent') {
      throw new ConcurrentRefreshException();
    }

    if (rotationResult !== 'rotated') {
      throw new UnauthorizedException('Refresh token không còn hợp lệ.');
    }

    this.setTokenCookies(tokens, response);
    return { user };
  }

  async authenticateAccessToken(accessToken: string): Promise<AuthUser> {
    const payload = await this.verifyToken(accessToken, 'access');

    if (this.tokenBlacklistService) {
      if (await this.tokenBlacklistService.isUserBlacklisted(payload.sub)) {
        throw new UnauthorizedException(
          'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.',
        );
      }
      if (await this.tokenBlacklistService.isTokenBlacklisted(accessToken)) {
        throw new UnauthorizedException('Phiên đăng nhập đã bị thu hồi.');
      }
    }

    if (!(await this.authSessionsRepository.isActive(payload.sessionId, payload.sub))) {
      throw new UnauthorizedException('Access token không còn hợp lệ hoặc đã hết hạn.');
    }

    return this.loadTokenDatabaseUser(payload);
  }

  async logout(
    refreshToken: string | undefined,
    response: Response,
    accessToken?: string,
  ): Promise<null> {
    if (accessToken && this.tokenBlacklistService) {
      await this.tokenBlacklistService.blacklistToken(accessToken);
    }

    if (refreshToken) {
      try {
        const payload = await this.verifyToken(refreshToken, 'refresh');
        await this.authSessionsRepository.revoke(payload.sessionId);
      } catch {
        // Always clear client cookies even when their refresh token is expired or malformed.
      }
    }

    response.clearCookie(ACCESS_COOKIE, this.accessCookieOptions());
    response.clearCookie(ACCESS_COOKIE, {
      ...this.accessCookieOptions(),
      path: '/api',
    });
    response.clearCookie(REFRESH_COOKIE, this.refreshCookieOptions());
    response.clearCookie(REFRESH_COOKIE, {
      ...this.refreshCookieOptions(),
      path: LEGACY_REFRESH_COOKIE_PATH,
    });
    response.clearCookie(REFRESH_COOKIE, {
      ...this.refreshCookieOptions(),
      path: '/',
    });
    return null;
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<{ message: string; success: boolean }> {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Mật khẩu xác nhận không khớp.');
    }

    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException('Mật khẩu mới không được trùng với mật khẩu hiện tại.');
    }

    const user = await this.usersRepository.findByIdWithPassword(userId);
    if (!user?.passwordHash) {
      throw new NotFoundException('Không tìm thấy thông tin tài khoản người dùng.');
    }

    const passwordMatches = await this.passwordMatches(dto.currentPassword, user.passwordHash);
    if (!passwordMatches) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác.');
    }

    const passwordHash = await hash(dto.newPassword, 12);
    await this.usersRepository.updateUser(userId, { passwordHash });

    return {
      message: 'Đổi mật khẩu thành công.',
      success: true,
    };
  }

  async uploadAvatar(
    userId: string,
    file: UploadedAvatarFile,
  ): Promise<{ avatarUrl: string; message: string; success: boolean }> {
    return uploadUserAvatarAsset(this.usersRepository, this.minioStorageService, userId, file);
  }

  async getAvatarStream(userId: string): Promise<{ mimeType: string; stream: Readable }> {
    return resolveUserAvatarStream(this.usersRepository, this.minioStorageService, userId);
  }

  private async createSession(user: AuthUser, response: Response): Promise<void> {
    const sessionId = randomUUID();
    const tokens = await this.createTokens(user, sessionId);
    await this.authSessionsRepository.create(
      sessionId,
      user.id,
      tokens.refreshToken,
      this.refreshTokenExpiresAt(),
    );
    this.setTokenCookies(tokens, response);
  }

  private async createTokens(user: AuthUser, sessionId: string): Promise<SessionTokens> {
    const commonPayload = {
      authVersion: AUTH_VERSION,
      role: this.requireSingleRole(user),
      sessionId,
      sub: user.id,
    };
    const [accessToken, refreshToken] = await Promise.all([
      this.signToken(
        { ...commonPayload, tokenType: 'access' },
        'JWT_ACCESS_SECRET',
        'JWT_ACCESS_TTL_SECONDS',
      ),
      this.signToken(
        { ...commonPayload, tokenType: 'refresh' },
        'JWT_REFRESH_SECRET',
        'JWT_REFRESH_TTL_SECONDS',
      ),
    ]);

    return { accessToken, refreshToken };
  }

  private setTokenCookies(tokens: SessionTokens, response: Response): void {
    response.cookie(ACCESS_COOKIE, tokens.accessToken, this.accessCookieOptions());
    response.cookie(REFRESH_COOKIE, tokens.refreshToken, this.refreshCookieOptions());
  }

  private async signToken(
    payload: JwtPayload,
    secretKey: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET',
    ttlKey: 'JWT_ACCESS_TTL_SECONDS' | 'JWT_REFRESH_TTL_SECONDS',
  ): Promise<string> {
    return this.jwtService.signAsync(payload, {
      algorithm: 'HS256',
      audience: this.configService.getOrThrow<string>('JWT_AUDIENCE'),
      expiresIn: this.configService.getOrThrow<number>(ttlKey),
      issuer: this.configService.getOrThrow<string>('JWT_ISSUER'),
      jwtid: randomUUID(),
      secret: this.configService.getOrThrow<string>(secretKey),
    });
  }

  private async verifyToken(
    token: string,
    tokenType: JwtPayload['tokenType'],
  ): Promise<JwtPayload> {
    const secretKey = tokenType === 'access' ? 'JWT_ACCESS_SECRET' : 'JWT_REFRESH_SECRET';

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        algorithms: ['HS256'],
        audience: this.configService.getOrThrow<string>('JWT_AUDIENCE'),
        issuer: this.configService.getOrThrow<string>('JWT_ISSUER'),
        secret: this.configService.getOrThrow<string>(secretKey),
      });

      if (
        payload.tokenType !== tokenType ||
        payload.authVersion !== AUTH_VERSION ||
        !isRoleCode(payload.role) ||
        !payload.sessionId ||
        !payload.sub
      ) {
        throw new Error('Unexpected JWT claims.');
      }

      if (!isSystemRoleCode(payload.role)) {
        const activeCustomRole = await this.roleModel
          .findOne({ code: payload.role, status: 'ACTIVE' })
          .lean();
        if (!activeCustomRole) {
          throw new Error('Unrecognized custom role.');
        }
      }

      return payload;
    } catch {
      throw new UnauthorizedException(
        tokenType === 'access'
          ? 'Access token không hợp lệ hoặc đã hết hạn.'
          : 'Refresh token không hợp lệ hoặc đã hết hạn.',
      );
    }
  }

  private sanitizeUser(record: AuthUserRecord, permissions: string[] = []): AuthUser {
    const roleCodes: RoleCode[] =
      record.roleCodes && record.roleCodes.length > 0
        ? record.roleCodes
        : [this.resolveRole(record.role)];
    return {
      avatarUrl: record.avatarUrl ?? null,
      createdAt: record.createdAt ?? null,
      displayName: record.displayName ?? record.name,
      permissionGrants: record.permissionGrants ?? [],
      permissionRevocations: record.permissionRevocations ?? [],
      email: record.email.trim().toLowerCase(),
      facultyCodes: record.facultyCodes ?? [],
      id: record.id,
      institutionalCode: record.institutionalCode,
      institutionalEmail: (record.institutionalEmail ?? record.email).trim().toLowerCase(),
      majorCodes: record.majorCodes ?? [],
      name: record.name,
      permissions,
      programIds: record.programIds ?? [],
      role: roleCodes[0],
      roleCodes,
    };
  }

  private async resolvePermissions(record: AuthUserRecord): Promise<string[]> {
    const roleCodes = [this.resolveRole(record.role)];
    const permissions = new Set<string>(record.permissionGrants ?? []);
    if (roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      (ROLE_BASE_PERMISSIONS['SYSTEM_ADMINISTRATOR'] ?? []).forEach((p) => permissions.add(p));
    }

    const roleDocs = await this.roleModel.find({ code: { $in: roleCodes } }).lean();
    const roleDocMap = new Map(roleDocs.map((r) => [r.code, r]));

    for (const code of roleCodes) {
      const roleDoc = roleDocMap.get(code);
      if (roleDoc?.status === 'INACTIVE' && code !== 'SYSTEM_ADMINISTRATOR') {
        continue;
      }
      (roleDoc?.permissions ?? []).forEach((p) => permissions.add(p.permissionCode));
      if (!roleDoc?.permissionsConfigured && code !== 'SYSTEM_ADMINISTRATOR') {
        const perms = ROLE_BASE_PERMISSIONS[code] ?? [];
        perms.forEach((p) => permissions.add(p));
      }
    }

    (record.permissionRevocations ?? []).forEach((permission) => permissions.delete(permission));
    return Array.from(permissions);
  }

  private resolveRole(role: string | undefined): RoleCode {
    const configuredRole = role?.trim();

    if (!isRoleCode(configuredRole)) {
      throw new UnauthorizedException('Tài khoản không có vai trò hợp lệ.');
    }

    return configuredRole;
  }

  private requireSingleRole(user: AuthUser): RoleCode {
    if (user.roleCodes.length !== 1 || !isRoleCode(user.roleCodes[0])) {
      throw new UnauthorizedException('Tài khoản không có vai trò hợp lệ.');
    }

    return user.roleCodes[0];
  }

  private async assertTokenMatchesDatabaseUser(payload: JwtPayload, user: AuthUser): Promise<void> {
    const databaseRole = this.requireSingleRole(user);

    if (payload.sub === user.id && payload.role === databaseRole) {
      return;
    }

    await this.authSessionsRepository.revoke(payload.sessionId);
    throw new UnauthorizedException(
      'Danh tính hoặc vai trò trong token không còn khớp với cơ sở dữ liệu.',
    );
  }

  private async loadTokenDatabaseUser(payload: JwtPayload): Promise<AuthUser> {
    const record = await this.usersRepository.findActiveByIdAndRole(payload.sub, payload.role);

    if (!record || record.status === 'DISABLED') {
      await this.authSessionsRepository.revoke(payload.sessionId);
      if (this.tokenBlacklistService) {
        await this.tokenBlacklistService.blacklistUser(payload.sub);
      }
      throw new UnauthorizedException(
        'Tài khoản của bạn đã bị khóa hoặc không còn hoạt động trên hệ thống.',
      );
    }

    const permissions = await this.resolvePermissions(record);
    const user = this.sanitizeUser(record, permissions);
    await this.assertTokenMatchesDatabaseUser(payload, user);
    return user;
  }

  private passwordMatches(actual: string, expectedHash: string): Promise<boolean> {
    return compare(actual, expectedHash);
  }

  private baseCookieOptions(): CookieOptions {
    const frontendUrl =
      typeof this.configService.get === 'function'
        ? (this.configService.get<string>('FRONTEND_URL') ?? '')
        : '';
    const cookieSecure =
      typeof this.configService.get === 'function'
        ? this.configService.get<string>('COOKIE_SECURE')
        : undefined;

    const isHttps = typeof frontendUrl === 'string' && frontendUrl.startsWith('https://');
    const secure = cookieSecure !== undefined ? cookieSecure === 'true' : isHttps;

    return {
      httpOnly: true,
      sameSite: secure ? 'none' : 'lax',
      secure,
    };
  }

  private accessCookieOptions(): CookieOptions {
    return {
      ...this.baseCookieOptions(),
      maxAge: this.configService.getOrThrow<number>('JWT_REFRESH_TTL_SECONDS') * 1_000,
      path: '/',
    };
  }

  private refreshCookieOptions(): CookieOptions {
    return {
      ...this.baseCookieOptions(),
      maxAge: this.configService.getOrThrow<number>('JWT_REFRESH_TTL_SECONDS') * 1_000,
      path: REFRESH_COOKIE_PATH,
    };
  }

  private refreshTokenExpiresAt(): Date {
    return new Date(
      Date.now() + this.configService.getOrThrow<number>('JWT_REFRESH_TTL_SECONDS') * 1_000,
    );
  }
}
