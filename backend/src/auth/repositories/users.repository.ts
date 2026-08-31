import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Model } from 'mongoose';

import { personTypeForRole, type AuthUserRecord, type RoleCode } from '../auth.types';
import { AuthUserEntity, type AuthUserDocument } from '../schemas/auth-user.schema';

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

  async findByIdWithPasswordHash(id: string): Promise<AuthUserRecord | null> {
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
    facultyCodes?: string[];
    institutionalCode: string;
    institutionalEmail: string;
    majorCodes?: string[];
    name: string;
    passwordHash: string;
    personType?: 'STAFF' | 'STUDENT';
    programIds?: string[];
    role: RoleCode;
    status?: 'ACTIVE' | 'DISABLED';
  }, session?: ClientSession): Promise<AuthUserRecord> {
    const [created] = await this.authUserModel.create([
      {
        facultyCodes: data.facultyCodes ?? [],
        institutionalCode: data.institutionalCode.trim().toLowerCase(),
        institutionalEmail: data.institutionalEmail.trim().toLowerCase(),
        majorCodes: data.majorCodes ?? [],
        name: data.name.trim(),
        passwordHash: data.passwordHash,
        personType: data.personType ?? personTypeForRole(data.role),
        programIds: data.programIds ?? [],
        role: data.role,
        status: data.status ?? 'ACTIVE',
      },
    ], { session });

    return this.toRecord(created);
  }

  async updateUser(
    id: string,
    data: {
      facultyCodes?: string[];
      institutionalEmail?: string;
      majorCodes?: string[];
      name?: string;
      passwordHash?: string;
      programIds?: string[];
      role?: RoleCode;
      status?: 'ACTIVE' | 'DISABLED';
    },
    session?: ClientSession,
  ): Promise<AuthUserRecord | null> {
    const updateFields: Record<string, unknown> = {};
    if (data.name !== undefined) updateFields.name = data.name.trim();
    if (data.institutionalEmail !== undefined) {
      updateFields.institutionalEmail = data.institutionalEmail.trim().toLowerCase();
    }
    if (data.role !== undefined) updateFields.role = data.role;
    if (data.status !== undefined) updateFields.status = data.status;
    if (data.facultyCodes !== undefined) updateFields.facultyCodes = data.facultyCodes;
    if (data.majorCodes !== undefined) updateFields.majorCodes = data.majorCodes;
    if (data.programIds !== undefined) updateFields.programIds = data.programIds;
    if (data.passwordHash !== undefined) updateFields.passwordHash = data.passwordHash;

    const user = await this.authUserModel
      .findByIdAndUpdate(id, { $set: updateFields }, { returnDocument: 'after', session })
      .exec();

    return user ? this.toRecord(user) : null;
  }

  async findCoordinators(filter: Record<string, unknown>): Promise<AuthUserRecord[]> {
    const users = await this.authUserModel
      .find({ ...filter, role: 'KSTN_PROGRAM_COORDINATOR' })
      .sort({ name: 1 })
      .exec();

    return users.map((u) => this.toRecord(u));
  }

  private toRecord(user: AuthUserDocument): AuthUserRecord {
    return {
      createdAt: user.createdAt?.toISOString() ?? new Date().toISOString(),
      email: user.institutionalEmail,
      facultyCodes: user.facultyCodes ?? [],
      id: user._id.toString(),
      institutionalCode: user.institutionalCode,
      majorCodes: user.majorCodes ?? [],
      name: user.name,
      passwordHash: user.passwordHash,
      personType: user.personType,
      programIds: user.programIds ?? [],
      role: user.role,
      status: user.status,
    };
  }
}
