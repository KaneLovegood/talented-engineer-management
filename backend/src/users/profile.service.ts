import { mkdir, rm } from 'node:fs/promises';
import { basename, join, resolve, sep } from 'node:path';

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import sharp from 'sharp';
import { type ClientSession, type Connection, type Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { isRoleCode, type AuthUser, type AuthUserRecord } from '../auth/auth.types';
import { UsersRepository } from '../auth/repositories/users.repository';
import { AuthUserEntity, type AuthUserDocument } from '../auth/schemas/auth-user.schema';
import { AuditLogEntity, type AuditLogDocument } from '../database/schemas/audit-log.schema';
import { UpdateOwnProfileDto } from './dto/update-own-profile.dto';
import type { OwnProfile } from './profile.types';
import { StaffProfileEntity, type StaffProfileDocument } from './schemas/staff-profile.schema';
import { StudentProfileEntity, type StudentProfileDocument } from './schemas/student-profile.schema';

type ProfileDocument = StudentProfileDocument | StaffProfileDocument;

@Injectable()
export class ProfileService implements OnModuleInit {
  private readonly avatarDirectory = join(process.cwd(), 'uploads', 'avatars');

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(StudentProfileEntity.name)
    private readonly studentProfileModel: Model<StudentProfileDocument>,
    @InjectModel(StaffProfileEntity.name)
    private readonly staffProfileModel: Model<StaffProfileDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly usersRepository: UsersRepository,
  ) {}

  async onModuleInit(): Promise<void> {
    await mkdir(this.avatarDirectory, { recursive: true });
  }

  async getOwnProfile(user: AuthUser): Promise<OwnProfile> {
    const [record, profile] = await this.requireProfile(user.id, true);
    return this.toOwnProfile(record, profile);
  }

  async updateOwnProfile(user: AuthUser, dto: UpdateOwnProfileDto): Promise<OwnProfile> {
    const [record] = await this.requireProfile(user.id);
    const name = dto.name === undefined ? undefined : this.normalizeName(dto.name);
    const dateOfBirth = dto.dateOfBirth === undefined || dto.dateOfBirth === null
      ? dto.dateOfBirth
      : this.parseDateOfBirth(dto.dateOfBirth);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        if (name !== undefined) {
          await this.updateUserName(record.id, name, session);
        }
        await this.updateProfileFields(record, {
          dateOfBirth,
          phone: dto.phone,
        }, session);
        await this.createAudit(user, 'UPDATE_OWN_PROFILE', record.id, {
          updatedFields: Object.keys(dto),
        }, session);
      });
    } finally {
      await session.endSession();
    }
    return this.getOwnProfile(user);
  }

  async updateAvatar(user: AuthUser, file: { buffer: Buffer } | undefined): Promise<OwnProfile> {
    if (!file) {
      throw new BadRequestException({ code: 'AVATAR_REQUIRED', message: 'Avatar file is required.' });
    }
    const [record, profile] = await this.requireProfile(user.id, true);
    const storageKey = `${uuidv7()}.webp`;
    const path = this.avatarPath(storageKey);
    try {
      const image = sharp(file.buffer);
      const metadata = await image.metadata();
      if (metadata.format !== 'jpeg' && metadata.format !== 'png') {
        throw new BadRequestException({ code: 'AVATAR_INVALID_FORMAT', message: 'Only PNG and JPEG images are accepted.' });
      }
      await image.rotate().resize(512, 512, { fit: 'cover' }).webp().toFile(path);
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException({ code: 'AVATAR_INVALID_FORMAT', message: 'The avatar is not a valid image.' });
    }

    const oldStorageKey = profile.avatarStorageKey;
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.updateAvatarStorageKey(record, storageKey, session);
        await this.createAudit(user, 'UPDATE_OWN_AVATAR', record.id, {}, session);
      });
    } catch (error) {
      await this.removeAvatarFile(storageKey);
      throw error;
    } finally {
      await session.endSession();
    }
    if (oldStorageKey) await this.removeAvatarFile(oldStorageKey);
    return this.getOwnProfile(user);
  }

  async deleteAvatar(user: AuthUser): Promise<OwnProfile> {
    const [record, profile] = await this.requireProfile(user.id, true);
    const storageKey = profile.avatarStorageKey;
    if (!storageKey) {
      throw new NotFoundException({ code: 'AVATAR_NOT_FOUND', message: 'Avatar not found.' });
    }
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.updateAvatarStorageKey(record, undefined, session);
        await this.createAudit(user, 'DELETE_OWN_AVATAR', record.id, {}, session);
      });
    } finally {
      await session.endSession();
    }
    await this.removeAvatarFile(storageKey);
    return this.getOwnProfile(user);
  }

  async getAvatar(user: AuthUser): Promise<string> {
    const [, profile] = await this.requireProfile(user.id, true);
    if (!profile.avatarStorageKey) {
      throw new NotFoundException({ code: 'AVATAR_NOT_FOUND', message: 'Avatar not found.' });
    }
    const path = this.avatarPath(profile.avatarStorageKey);
    try {
      await sharp(path).metadata();
      return path;
    } catch {
      throw new NotFoundException({ code: 'AVATAR_NOT_FOUND', message: 'Avatar not found.' });
    }
  }

  private async requireProfile(
    userId: string,
    includeAvatarStorageKey = false,
  ): Promise<[AuthUserRecord, ProfileDocument]> {
    const record = await this.usersRepository.findById(userId);
    if (!record) throw new NotFoundException('User not found.');
    const profile = record.personType === 'STUDENT'
      ? await this.studentProfileModel.findOne({ userId }).select(includeAvatarStorageKey ? '+avatarStorageKey' : '').exec()
      : await this.staffProfileModel.findOne({ userId }).select(includeAvatarStorageKey ? '+avatarStorageKey' : '').exec();
    if (!profile) {
      throw new ConflictException({
        code: 'PROFILE_NOT_INITIALIZED',
        message: 'Profile has not been initialized.',
      });
    }
    return [record, profile];
  }

  private toOwnProfile(record: AuthUserRecord, profile: ProfileDocument): OwnProfile {
    const role = isRoleCode(record.role) ? record.role : 'STUDENT';
    const studentProfile = record.personType === 'STUDENT'
      ? profile as StudentProfileDocument
      : undefined;
    const student = studentProfile?.studentCode && studentProfile.majorId && studentProfile.cohort
      ? {
          studentCode: studentProfile.studentCode,
          majorId: studentProfile.majorId,
          cohort: studentProfile.cohort,
        }
      : null;
    return {
      userId: record.id,
      personType: record.personType,
      name: record.name,
      email: record.email,
      institutionalCode: record.institutionalCode,
      roleCodes: [role],
      status: record.status,
      facultyCodes: record.facultyCodes ?? [],
      majorCodes: record.majorCodes ?? [],
      programIds: record.programIds ?? [],
      createdAt: record.createdAt ?? null,
      phone: profile.phone ?? null,
      dateOfBirth: profile.dateOfBirth ? profile.dateOfBirth.toISOString().slice(0, 10) : null,
      avatarUrl: profile.avatarStorageKey
        ? `/api/users/me/profile/avatar?v=${profile.updatedAt.getTime()}`
        : null,
      student,
    };
  }

  private parseDateOfBirth(value: string): Date {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value || date > new Date()) {
      throw new BadRequestException({ code: 'DATE_OF_BIRTH_INVALID', message: 'Date of birth must not be in the future.' });
    }
    return date;
  }

  private normalizeName(value: string): string {
    const name = value.trim();
    if (name.length < 2 || name.length > 120) {
      throw new BadRequestException({ code: 'NAME_INVALID', message: 'Name must contain 2 to 120 characters.' });
    }
    return name;
  }

  private async updateUserName(userId: string, name: string, session: ClientSession): Promise<void> {
    await this.authUserModel.updateOne(
      { _id: userId },
      { $set: { name: name.trim() } },
      { session },
    );
  }

  private async updateProfileFields(
    record: AuthUserRecord,
    values: { dateOfBirth?: Date | null; phone?: string | null },
    session: ClientSession,
  ): Promise<void> {
    const set: Record<string, unknown> = {};
    const unset: Record<string, ''> = {};
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) continue;
      if (value === null) unset[key] = '';
      else set[key] = typeof value === 'string' ? value.trim() : value;
    }
    if (!Object.keys(set).length && !Object.keys(unset).length) return;
    const update = {
      ...(Object.keys(set).length ? { $set: set } : {}),
      ...(Object.keys(unset).length ? { $unset: unset } : {}),
    };
    if (record.personType === 'STUDENT') {
      await this.studentProfileModel.updateOne({ userId: record.id }, update, { session });
      return;
    }
    await this.staffProfileModel.updateOne({ userId: record.id }, update, { session });
  }

  private async updateAvatarStorageKey(
    record: AuthUserRecord,
    storageKey: string | undefined,
    session: ClientSession,
  ): Promise<void> {
    const update = storageKey
      ? { $set: { avatarStorageKey: storageKey } }
      : { $unset: { avatarStorageKey: '' } };
    if (record.personType === 'STUDENT') {
      await this.studentProfileModel.updateOne({ userId: record.id }, update, { session });
      return;
    }
    await this.staffProfileModel.updateOne({ userId: record.id }, update, { session });
  }

  private async createAudit(
    user: AuthUser,
    action: string,
    entityId: string,
    metadata: Record<string, unknown>,
    session: ClientSession,
  ): Promise<void> {
    await this.auditModel.create([{
      _id: uuidv7(),
      action,
      actorRole: user.roleCodes[0],
      actorUserId: user.id,
      entityId,
      entityType: 'AuthUser',
      metadata,
    }], { session });
  }

  private avatarPath(storageKey: string): string {
    const avatarDirectory = resolve(this.avatarDirectory);
    const path = resolve(avatarDirectory, storageKey);
    if (basename(storageKey) !== storageKey || !path.startsWith(`${avatarDirectory}${sep}`)) {
      throw new NotFoundException({ code: 'AVATAR_NOT_FOUND', message: 'Avatar not found.' });
    }
    return path;
  }

  private async removeAvatarFile(storageKey: string): Promise<void> {
    await rm(this.avatarPath(storageKey), { force: true });
  }
}
