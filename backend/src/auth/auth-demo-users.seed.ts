import { hash } from 'bcrypt';
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import type { Model } from 'mongoose';

import { BCRYPT_COST, DEMO_PASSWORD, DEMO_USERS } from './demo-users.data';
import { AuthSessionEntity, type AuthSessionDocument } from './schemas/auth-session.schema';
import { AuthUserEntity, type AuthUserDocument } from './schemas/auth-user.schema';

@Injectable()
export class AuthDemoUsersSeed implements OnApplicationBootstrap {
  constructor(
    private readonly configService: ConfigService,
    @InjectModel(AuthSessionEntity.name)
    private readonly authSessionModel: Model<AuthSessionDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!this.configService.getOrThrow<boolean>('AUTH_SEED_DEMO_USERS')) {
      return;
    }

    await Promise.all([this.authSessionModel.createIndexes(), this.authUserModel.createIndexes()]);
    const passwordHash = await hash(DEMO_PASSWORD, BCRYPT_COST);

    await Promise.all(
      DEMO_USERS.map((user) =>
        this.authUserModel.updateOne(
          { institutionalCode: user.institutionalCode },
          {
            $set: {
              ...user,
              passwordHash,
              status: 'ACTIVE',
            },
          },
          { runValidators: true, upsert: true },
        ),
      ),
    );
  }
}
