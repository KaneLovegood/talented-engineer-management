import { createHash } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Model } from 'mongoose';

import { type AuthSessionDocument, AuthSessionEntity } from '../schemas/auth-session.schema';

export type RefreshRotationResult = 'concurrent' | 'invalid' | 'reused' | 'rotated';

const REFRESH_ROTATION_GRACE_MS = 15_000;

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
    const currentRefreshTokenHash = this.hashToken(currentRefreshToken);
    const rotatedSession = await this.authSessionModel
      .findOneAndUpdate(
        {
          expiresAt: { $gt: now },
          refreshTokenHash: currentRefreshTokenHash,
          sessionId: id,
          userId,
        },
        {
          $set: {
            expiresAt,
            previousRefreshTokenHash: currentRefreshTokenHash,
            previousRefreshTokenValidUntil: new Date(now.getTime() + REFRESH_ROTATION_GRACE_MS),
            refreshTokenHash: this.hashToken(nextRefreshToken),
          },
        },
        { returnDocument: 'before' },
      )
      .exec();

    if (rotatedSession) {
      return 'rotated';
    }

    const activeSession = await this.authSessionModel
      .findOne({ expiresAt: { $gt: now }, sessionId: id, userId })
      .select('previousRefreshTokenHash previousRefreshTokenValidUntil')
      .lean()
      .exec();

    if (activeSession) {
      if (
        activeSession.previousRefreshTokenHash === currentRefreshTokenHash &&
        activeSession.previousRefreshTokenValidUntil &&
        activeSession.previousRefreshTokenValidUntil > now
      ) {
        return 'concurrent';
      }

      // A valid but superseded token was presented. Revoke the whole session
      // outside the short concurrency grace period, so a stolen current
      // refresh token cannot continue to be used.
      await this.authSessionModel.deleteOne({ sessionId: id }).exec();
      return 'reused';
    }

    return 'invalid';
  }

  async revoke(id: string): Promise<void> {
    await this.authSessionModel.deleteOne({ sessionId: id }).exec();
  }

  async revokeAllForUser(userId: string, session?: ClientSession): Promise<void> {
    await this.authSessionModel.deleteMany({ userId }, { session }).exec();
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
