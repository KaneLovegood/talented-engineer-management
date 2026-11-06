import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type { AuthUserRecord, RoleCode } from '../auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../schemas/auth-user.schema';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
  ) {}

  async findById(id: string): Promise<AuthUserRecord | null> {
    const user = await this.authUserModel.findById(id).exec();
    return user ? this.toRecord(user) : null;
  }

  async findByIdWithPassword(id: string): Promise<AuthUserRecord | null> {
    const user = await this.authUserModel.findById(id).select('+passwordHash').exec();
    return user ? this.toRecord(user) : null;
  }

  async findByIdentifier(identifier: string): Promise<AuthUserRecord | null> {
    const normalizedIdentifier = identifier.trim().toLowerCase();
    const user = await this.authUserModel
      .findOne({
        $or: [
          { institutionalCode: normalizedIdentifier },
          { institutionalEmail: normalizedIdentifier },
        ],
      })
      .select('+passwordHash')
      .exec();

    return user ? this.toRecord(user) : null;
  }

  async findActiveByIdAndRole(id: string, role: RoleCode): Promise<AuthUserRecord | null> {
    const user = await this.authUserModel.findOne({ _id: id, role, status: 'ACTIVE' }).exec();
    return user ? this.toRecord(user) : null;
  }

  async findUsers(
    filter: Record<string, unknown>,
    pagination: { limit: number; skip: number },
  ): Promise<{ total: number; users: AuthUserRecord[] }> {
    const [users, total] = await Promise.all([
      this.authUserModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .exec(),
      this.authUserModel.countDocuments(filter).exec(),
    ]);

    return {
      total,
      users: users.map((u) => this.toRecord(u)),
    };
  }

  async createUser(data: {
    directPermissions?: string[];
    permissionGrants?: string[];
    permissionRevocations?: string[];
    facultyCodes?: string[];
    institutionalCode: string;
    institutionalEmail: string;
    majorCodes?: string[];
    name: string;
    passwordHash: string;
    programIds?: string[];
    role: RoleCode;
    status?: 'ACTIVE' | 'DISABLED';
  }): Promise<AuthUserRecord> {
    const [created] = await this.authUserModel.create([
      {
        facultyCodes: data.facultyCodes ?? [],
        directPermissions: data.directPermissions ?? [],
        permissionGrants: data.permissionGrants ?? [],
        permissionRevocations: data.permissionRevocations ?? [],
        institutionalCode: data.institutionalCode.trim().toLowerCase(),
        institutionalEmail: data.institutionalEmail.trim().toLowerCase(),
        majorCodes: data.majorCodes ?? [],
        name: data.name.trim(),
        passwordHash: data.passwordHash,
        programIds: data.programIds ?? [],
        role: data.role,
        status: data.status ?? 'ACTIVE',
      },
    ]);

    return this.toRecord(created);
  }

  async updateUser(
    id: string,
    data: {
      directPermissions?: string[];
      permissionGrants?: string[];
      permissionRevocations?: string[];
      avatarStorageKey?: string | null;
      avatarUrl?: string | null;
      facultyCodes?: string[];
      institutionalEmail?: string;
      majorCodes?: string[];
      name?: string;
      passwordHash?: string;
      programIds?: string[];
      role?: RoleCode;
      status?: 'ACTIVE' | 'DISABLED';
    },
  ): Promise<AuthUserRecord | null> {
    const updateFields: Record<string, unknown> = {};
    if (data.name !== undefined) {
      updateFields.name = data.name.trim();
    }
    if (data.institutionalEmail !== undefined) {
      updateFields.institutionalEmail = data.institutionalEmail.trim().toLowerCase();
    }
    if (data.role !== undefined) {
      updateFields.role = data.role;
    }
    if (data.status !== undefined) {
      updateFields.status = data.status;
    }
    if (data.facultyCodes !== undefined) {
      updateFields.facultyCodes = data.facultyCodes;
    }
    if (data.directPermissions !== undefined) {
      updateFields.directPermissions = data.directPermissions;
    }
    if (data.permissionGrants !== undefined) {
      updateFields.permissionGrants = data.permissionGrants;
    }
    if (data.permissionRevocations !== undefined) {
      updateFields.permissionRevocations = data.permissionRevocations;
    }
    if (data.majorCodes !== undefined) {
      updateFields.majorCodes = data.majorCodes;
    }
    if (data.programIds !== undefined) {
      updateFields.programIds = data.programIds;
    }
    if (data.passwordHash !== undefined) {
      updateFields.passwordHash = data.passwordHash;
    }
    if (data.avatarUrl !== undefined) {
      updateFields.avatarUrl = data.avatarUrl;
    }
    if (data.avatarStorageKey !== undefined) {
      updateFields.avatarStorageKey = data.avatarStorageKey;
    }

    const user = await this.authUserModel
      .findByIdAndUpdate(id, { $set: updateFields }, { returnDocument: 'after' })
      .exec();

    return user ? this.toRecord(user) : null;
  }

  async findCoordinators(
    filter: Record<string, unknown>,
    options?: { limit: number; skip: number },
  ): Promise<{ coordinators: AuthUserRecord[]; total: number }> {
    const query = this.authUserModel
      .find({ ...filter, role: 'KSTN_PROGRAM_COORDINATOR' })
      .sort({ name: 1 });

    if (options) {
      const [users, total] = await Promise.all([
        query.skip(options.skip).limit(options.limit).exec(),
        this.authUserModel.countDocuments({ ...filter, role: 'KSTN_PROGRAM_COORDINATOR' }).exec(),
      ]);
      return {
        coordinators: users.map((u) => this.toRecord(u)),
        total,
      };
    }

    const users = await query.exec();
    return {
      coordinators: users.map((u) => this.toRecord(u)),
      total: users.length,
    };
  }

  private toRecord(user: AuthUserDocument): AuthUserRecord {
    return {
      avatarStorageKey: user.avatarStorageKey ?? undefined,
      avatarUrl: user.avatarUrl ?? null,
      createdAt: user.createdAt?.toISOString() ?? new Date().toISOString(),
      directPermissions: user.directPermissions ?? [],
      permissionGrants: user.permissionGrants ?? [],
      permissionRevocations: user.permissionRevocations ?? [],
      displayName: user.name,
      email: user.institutionalEmail,
      facultyCodes: user.facultyCodes ?? [],
      id: user._id.toString(),
      institutionalCode: user.institutionalCode,
      institutionalEmail: user.institutionalEmail,
      majorCodes: user.majorCodes ?? [],
      name: user.name,
      passwordHash: user.passwordHash,
      programIds: user.programIds ?? [],
      role: user.role,
      roleCodes: user.role ? [user.role] : [],
      status: user.status,
    };
  }
}
