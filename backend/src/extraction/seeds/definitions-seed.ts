import { createHash } from 'node:crypto';

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import {
  DefinitionCatalogSnapshotDocument,
  DefinitionCatalogSnapshotEntity,
} from '../schemas/definition-catalog-snapshot.schema';
import {
  DocumentDefinitionDocument,
  DocumentDefinitionEntity,
} from '../schemas/document-definition.schema';

export const INITIAL_IELTS_DEFINITION = {
  definitionId: 'IELTS',
  version: 3,
  category: 'ENGLISH_CERTIFICATE',
  status: 'PUBLISHED' as const,
  classificationProfile: {
    id: 'IELTS_CLASS_V3',
    version: 3,
    hash: 'sha256_class_v3',
    requiredPatterns: [],
    indicatorPatterns: [
      { pattern: 'IELTS', weight: 0.45, region: 'top_30_percent' as const },
      {
        pattern: 'ENGLISH LANGUAGE TESTING SYSTEM',
        weight: 0.45,
        region: 'top_30_percent' as const,
      },
      { pattern: 'Test Report Form', weight: 0.25, region: 'top_30_percent' as const },
      { pattern: 'Test Results', weight: 0.1 },
      { pattern: 'Overall Band Score', weight: 0.2 },
      { pattern: 'Listening', weight: 0.05 },
      { pattern: 'Reading', weight: 0.05 },
    ],
    negativePatterns: [{ pattern: 'TOEIC', penalty: 0.8 }],
    threshold: 0.85,
    margin: 0.15,
  },
  fields: [
    {
      key: 'candidate_name',
      type: 'string' as const,
      required: true,
      strategy: 'nearest_right' as const,
      anchors: ['Candidate Name', 'Family Name', 'Name'],
      validation: { min_length: 2 },
    },
    {
      key: 'overall_score',
      type: 'decimal' as const,
      required: true,
      strategy: 'nearest_right' as const,
      anchors: ['Overall Band Score', 'Overall Score', 'Band Score', 'Overall'],
      validation: { min: 0, max: 9, step: 0.5 },
    },
    {
      key: 'listening_score',
      type: 'decimal' as const,
      required: false,
      strategy: 'nearest_right' as const,
      anchors: ['Listening'],
      validation: { min: 0, max: 9, step: 0.5 },
    },
    {
      key: 'reading_score',
      type: 'decimal' as const,
      required: false,
      strategy: 'nearest_right' as const,
      anchors: ['Reading'],
      validation: { min: 0, max: 9, step: 0.5 },
    },
    {
      key: 'writing_score',
      type: 'decimal' as const,
      required: false,
      strategy: 'nearest_right' as const,
      anchors: ['Writing'],
      validation: { min: 0, max: 9, step: 0.5 },
    },
    {
      key: 'speaking_score',
      type: 'decimal' as const,
      required: false,
      strategy: 'nearest_right' as const,
      anchors: ['Speaking'],
      validation: { min: 0, max: 9, step: 0.5 },
    },
    {
      key: 'level',
      type: 'enum' as const,
      required: false,
      strategy: 'nearest_right' as const,
      anchors: ['CEFR Level', 'CEFR'],
      validation: { allowed_values: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
    },
  ],
  verificationPolicy: {
    id: 'IELTS_VERIFY_V1',
    version: 1,
    hash: 'sha256_verify_v1',
    mode: 'AUTO_IF_CONFIDENT' as const,
    requiredQualityScore: 0.9,
    identityMatch: 'REQUIRED' as const,
  },
  identityPolicy: {
    id: 'IELTS_IDENTITY_V1',
    version: 1,
    hash: 'sha256_identity_v1',
    requiredEvidence: [{ type: 'NAME' as const, match: 'NORMALIZED' as const }],
  },
};

@Injectable()
export class DefinitionsSeedService implements OnModuleInit {
  private readonly logger = new Logger(DefinitionsSeedService.name);

  constructor(
    @InjectModel(DocumentDefinitionEntity.name)
    private readonly definitionsModel: Model<DocumentDefinitionDocument>,
    @InjectModel(DefinitionCatalogSnapshotEntity.name)
    private readonly catalogModel: Model<DefinitionCatalogSnapshotDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    const existingDef = await this.definitionsModel
      .findOne({ definitionId: 'IELTS', version: INITIAL_IELTS_DEFINITION.version })
      .lean()
      .exec();
    const jsonStr = JSON.stringify(INITIAL_IELTS_DEFINITION);
    const hash = createHash('sha256').update(jsonStr).digest('hex');

    if (!existingDef) {
      await this.definitionsModel.create({
        ...INITIAL_IELTS_DEFINITION,
        definitionHash: hash,
      });
      this.logger.log(`Seeded IELTS DocumentDefinition v${INITIAL_IELTS_DEFINITION.version}`);
    }

    const snapshotId = 'catalog_20260815_02';
    const existingCatalog = await this.catalogModel.findOne({ snapshotId }).lean().exec();
    if (!existingCatalog) {
      await this.catalogModel.create({
        snapshotId,
        catalogHash: createHash('sha256')
          .update(`IELTS:${INITIAL_IELTS_DEFINITION.version}:${hash}`)
          .digest('hex'),
        definitions: [
          {
            definitionId: 'IELTS',
            version: INITIAL_IELTS_DEFINITION.version,
            definitionHash: hash,
          },
        ],
        isCurrentActive: true,
      });
      this.logger.log(`Seeded CatalogSnapshot ${snapshotId}`);
    }

    await this.catalogModel.updateMany(
      { isCurrentActive: true, snapshotId: { $ne: snapshotId } },
      { $set: { isCurrentActive: false } },
    );
    await this.catalogModel.updateOne({ snapshotId }, { $set: { isCurrentActive: true } });
  }
}
