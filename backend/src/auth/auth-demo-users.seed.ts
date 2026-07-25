import { hash } from 'bcrypt';
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import type { Model } from 'mongoose';

import type { RoleCode } from './auth.types';
import { AuthSessionEntity, type AuthSessionDocument } from './schemas/auth-session.schema';
import { AuthUserEntity, type AuthUserDocument } from './schemas/auth-user.schema';

const DEMO_PASSWORD = 'Demo@123';
const BCRYPT_COST = 12;

interface DemoUser {
  institutionalEmail: string;
  institutionalCode: string;
  name: string;
  role: RoleCode;
}

const DEMO_USERS: DemoUser[] = [
  {
    institutionalCode: 'admin.demo',
    name: 'Nguyễn Minh Quản trị',
    institutionalEmail: 'admin.demo@iuh.edu.vn',
    role: 'SYSTEM_ADMINISTRATOR',
  },
  {
    institutionalCode: 'faculty.demo',
    name: 'Trần Thị Khoa',
    institutionalEmail: 'faculty.demo@iuh.edu.vn',
    role: 'FACULTY_ADMINISTRATOR',
  },
  {
    institutionalCode: 'major.demo',
    name: 'Lê Hoàng Nam',
    institutionalEmail: 'major.demo@iuh.edu.vn',
    role: 'MAJOR_HEAD',
  },
  {
    institutionalCode: 'student.demo',
    name: 'Phạm Gia Huy',
    institutionalEmail: 'student.demo@iuh.edu.vn',
    role: 'STUDENT',
  },
];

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
