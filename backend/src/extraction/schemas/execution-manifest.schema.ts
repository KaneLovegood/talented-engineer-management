import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { ClassificationResult } from '../extraction.types';
import type { WorkerExtractionInput } from '../extraction-input';

export interface ComponentPointer {
  id: string;
  version: number | string;
  hash: string;
}

@Schema({ collection: 'execution_manifests', timestamps: true, versionKey: false })
export class ExecutionManifestEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String, unique: true })
  jobId!: string;

  @Prop({ required: true, type: SchemaTypes.Mixed })
  input!: {
    sha256: string;
    mime: string;
    size: number;
    originalName: string;
  };

  @Prop({ required: true, type: SchemaTypes.Mixed })
  runtime!: {
    pipelineVersion: string;
    workerImageDigest?: string;
    pythonVersion?: string;
  };

  @Prop({ required: true, type: SchemaTypes.Mixed })
  catalog!: {
    snapshotId: string;
    hash: string;
  };

  @Prop({ default: null, type: SchemaTypes.Mixed })
  extractionInput!: WorkerExtractionInput | null;

  @Prop({ required: true, type: SchemaTypes.Mixed })
  ocr!: {
    engine: string;
    version?: string;
    modelHash?: string;
  };

  @Prop({ required: true, type: SchemaTypes.Mixed })
  nativeParser!: {
    engine: string;
    version?: string;
  };

  @Prop({ default: null, type: SchemaTypes.Mixed })
  classification?: {
    profileSetHash: string;
    result: ClassificationResult;
    candidates: Array<{ definitionId: string; score: number }>;
  } | null;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  selectedDefinition?: ComponentPointer | null;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  selectedAchievementType?: {
    id: string;
    code: string;
    schemaVersion: number;
  } | null;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  qualityProfile?: ComponentPointer | null;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  identityPolicy?: ComponentPointer | null;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  trustPolicy?: ComponentPointer | null;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  verificationPolicy?: ComponentPointer | null;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  academicPolicy?: ComponentPointer | null;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  normalizer?: { version: string } | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ExecutionManifestDocument = HydratedDocument<ExecutionManifestEntity>;
export const ExecutionManifestSchema = SchemaFactory.createForClass(ExecutionManifestEntity);
