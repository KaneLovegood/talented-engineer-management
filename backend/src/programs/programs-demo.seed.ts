import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import {
  YEAR_1_CRITERIA_PROFILE,
  YEAR_2_CRITERIA_PROFILE,
  type CriteriaProfileSeed,
} from './criteria-profile.seed-data';
import {
  CriteriaProfileDocument,
  CriteriaProfileEntity,
} from './schemas/criteria-profile.schema';
import { FacultyDocument, FacultyEntity } from './schemas/faculty.schema';
import { MajorDocument, MajorEntity } from './schemas/major.schema';
import { ProgramAuditDocument, ProgramAuditEntity } from './schemas/program-audit.schema';
import {
  ProgramVersionDocument,
  ProgramVersionEntity,
} from './schemas/program-version.schema';
import { ProgramDocument, ProgramEntity } from './schemas/program.schema';

@Injectable()
export class ProgramsDemoSeed implements OnApplicationBootstrap {
  constructor(
    private readonly configService: ConfigService,
    @InjectModel(CriteriaProfileEntity.name)
    private readonly criteriaProfileModel: Model<CriteriaProfileDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
    @InjectModel(ProgramAuditEntity.name)
    private readonly auditModel: Model<ProgramAuditDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ProgramVersionEntity.name)
    private readonly programVersionModel: Model<ProgramVersionDocument>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!this.configService.getOrThrow<boolean>('AUTH_SEED_DEMO_USERS')) {
      return;
    }

    await Promise.all([
      this.auditModel.createIndexes(),
      this.criteriaProfileModel.createIndexes(),
      this.facultyModel.createIndexes(),
      this.majorModel.createIndexes(),
      this.programModel.createIndexes(),
      this.programVersionModel.createIndexes(),
    ]);

    await this.facultyModel.bulkWrite([
      {
        updateOne: {
          filter: { code: 'FIT' },
          update: {
            $set: {
              code: 'FIT',
              isActive: true,
              name: 'Khoa Công nghệ Thông tin',
            },
          },
          upsert: true,
        },
      },
      {
        updateOne: {
          filter: { code: 'FEE' },
          update: {
            $set: {
              code: 'FEE',
              isActive: true,
              name: 'Khoa Công nghệ Điện',
            },
          },
          upsert: true,
        },
      },
    ]);

    await this.majorModel.bulkWrite([
      this.majorSeed('SE', 'FIT', 'Kỹ thuật phần mềm'),
      this.majorSeed('IT', 'FIT', 'Công nghệ thông tin'),
      this.majorSeed('EEE', 'FEE', 'Công nghệ kỹ thuật điện, điện tử'),
    ]);

    await this.criteriaProfileModel.bulkWrite([
      this.criteriaProfileSeed(YEAR_1_CRITERIA_PROFILE),
      this.criteriaProfileSeed(YEAR_2_CRITERIA_PROFILE),
      this.deactivateSupersededCriteriaProfiles(YEAR_1_CRITERIA_PROFILE),
      this.deactivateSupersededCriteriaProfiles(YEAR_2_CRITERIA_PROFILE),
    ]);
  }

  private majorSeed(code: string, facultyCode: string, name: string) {
    return {
      updateOne: {
        filter: { code },
        update: {
          $set: {
            code,
            facultyCode,
            isActive: true,
            name,
          },
        },
        upsert: true,
      },
    };
  }

  private criteriaProfileSeed(profile: CriteriaProfileSeed) {
    return {
      updateOne: {
        filter: { code: profile.code, versionCode: profile.versionCode },
        update: { $set: profile },
        upsert: true,
      },
    };
  }

  private deactivateSupersededCriteriaProfiles(profile: CriteriaProfileSeed) {
    return {
      updateMany: {
        filter: {
          code: profile.code,
          versionCode: { $ne: profile.versionCode },
        },
        update: { $set: { isActive: false } },
      },
    };
  }
}
