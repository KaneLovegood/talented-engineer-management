import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type { AuthUserRecord, RoleCode } from '../auth.types';
import { AuthUserEntity, type AuthUserDocument } from '../schemas/auth-user.schema';


@Injectable()
export class UsersRepository {
  constructor(
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
  ) {}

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

  async findActiveByIdAndRole(
    id: string,
    role: RoleCode,
  ): Promise<AuthUserRecord | null> {
    const user = await this.authUserModel
      .findOne({ _id: id, role, status: 'ACTIVE' })
      .exec();
    return user ? this.toRecord(user) : null;
  }

  private toRecord(user: AuthUserDocument): AuthUserRecord {
    return {
      createdAt: user.createdAt.toISOString(),
      email: user.institutionalEmail,
      facultyCodes: user.facultyCodes,
      id: user._id.toString(),
      institutionalCode: user.institutionalCode,
      majorCodes: user.majorCodes,
      name: user.name,
      passwordHash: user.passwordHash,
      programCodes: user.programCodes,
      role: user.role,
      status: user.status,
    };
  }
}
