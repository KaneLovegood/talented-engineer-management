import { createHash } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import { AuthSessionEntity, type AuthSessionDocument } from '../schemas/auth-session.schema';

export type RefreshRotationResult = 'invalid' | 'reused' | 'rotated';

@Injectable()
export class AuthSessionsRepository {
  constructor(
    @InjectModel(AuthSessionEntity.name)
    private readonly authSessionModel: Model<AuthSessionDocument>,
  ) {}

  async create(id: string, userId: string, refreshToken: string, expiresAt: Date): Promise<void> {
    await this.authSessionModel.create({
      expiresAt,
      sessionId: id,
      refreshTokenHash: this.hashToken(refreshToken),
      userId,
    });
  }

  async isActive(id: string, userId: string): Promise<boolean> {
    const session = await this.authSessionModel
      .exists({ expiresAt: { $gt: new Date() }, sessionId: id, userId })
      .exec();
    return session !== null;
  }

  async rotate(
    id: string,
    userId: string,
    currentRefreshToken: string,
    nextRefreshToken: string,
    expiresAt: Date,
  ): Promise<RefreshRotationResult> {
    const now = new Date();
    const rotatedSession = await this.authSessionModel
      .findOneAndUpdate(
        {
          expiresAt: { $gt: now },
          refreshTokenHash: this.hashToken(currentRefreshToken),
          sessionId: id,
          userId,
        },
        {
          $set: {
            expiresAt,
            refreshTokenHash: this.hashToken(nextRefreshToken),
          },
        },
        { new: false },
      )
      .exec();

    if (rotatedSession) {
      return 'rotated';
    }

    const activeSession = await this.authSessionModel
      .exists({ expiresAt: { $gt: now }, sessionId: id, userId })
      .exec();

    if (activeSession) {
      // A valid but superseded token was presented. Revoke the whole session
      // so that a stolen current refresh token cannot continue to be used.
      await this.authSessionModel.deleteOne({ sessionId: id }).exec();
      return 'reused';
    }

    return 'invalid';
  }

  async revoke(id: string): Promise<void> {
    await this.authSessionModel.deleteOne({ sessionId: id }).exec();
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
