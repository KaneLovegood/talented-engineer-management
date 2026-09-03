import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export type DefinitionStatus = 'DRAFT' | 'VALIDATING' | 'CANDIDATE' | 'PUBLISHED' | 'DEPRECATED';

export interface IndicatorPattern {
  pattern: string;
  weight: number;
  region?: 'top_30_percent' | 'bottom_30_percent' | 'anywhere';
}

export interface ClassificationProfileConfig {
  id: string;
  version: number;
  hash: string;
  requiredPatterns: IndicatorPattern[];
  indicatorPatterns: IndicatorPattern[];
  negativePatterns: Array<{ pattern: string; penalty: number }>;
  threshold: number;
  margin: number;
}

export interface FieldPrimitiveConfig {
  key: string;
  type: 'string' | 'decimal' | 'integer' | 'enum' | 'date' | 'table';
  required: boolean;
  strategy:
    | 'nearest_right'
    | 'nearest_below'
    | 'regex'
    | 'table'
    | 'anchor_value'
    | 'enum_map'
    | 'key_value';
  anchors: string[];
  regexPattern?: string;
  validation?: {
    min?: number;
    max?: number;
    step?: number;
    min_length?: number;
    allowed_values?: string[];
  };
}

export interface VerificationPolicyConfig {
  id: string;
  version: number;
  hash: string;
  mode: 'ALWAYS_REVIEW' | 'AUTO_IF_TRUSTED_SOURCE' | 'AUTO_IF_CONFIDENT';
  requiredQualityScore: number;
  identityMatch: 'REQUIRED' | 'OPTIONAL';
}

export interface IdentityPolicyConfig {
  id: string;
  version: number;
  hash: string;
  requiredEvidence: Array<{
    type: 'STUDENT_ID' | 'NAME' | 'DATE_OF_BIRTH';
    match: 'EXACT' | 'NORMALIZED';
  }>;
}

@Schema({ collection: 'document_definitions', timestamps: true, versionKey: false })
export class DocumentDefinitionEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, trim: true, type: String })
  definitionId!: string;

  @Prop({ required: true, type: Number })
  version!: number;

  @Prop({ required: true, trim: true, type: String })
  definitionHash!: string;

  @Prop({
    default: 'PUBLISHED',
    enum: ['DRAFT', 'VALIDATING', 'CANDIDATE', 'PUBLISHED', 'DEPRECATED'],
    required: true,
  })
  status!: DefinitionStatus;

  @Prop({ required: true, trim: true, type: String })
  category!: string; // e.g. ENGLISH_CERTIFICATE, ACADEMIC_TRANSCRIPT

  @Prop({ default: null, index: true, trim: true, type: String, uppercase: true })
  achievementTypeCode!: string | null;

  @Prop({ required: true, type: SchemaTypes.Mixed })
  classificationProfile!: ClassificationProfileConfig;

  @Prop({ default: [], type: [SchemaTypes.Mixed] })
  fields!: FieldPrimitiveConfig[];

  @Prop({ required: true, type: SchemaTypes.Mixed })
  verificationPolicy!: VerificationPolicyConfig;

  @Prop({ required: true, type: SchemaTypes.Mixed })
  identityPolicy!: IdentityPolicyConfig;

  createdAt!: Date;
  updatedAt!: Date;
}

export type DocumentDefinitionDocument = HydratedDocument<DocumentDefinitionEntity>;
export const DocumentDefinitionSchema = SchemaFactory.createForClass(DocumentDefinitionEntity);
DocumentDefinitionSchema.index({ definitionId: 1, version: 1 }, { unique: true });
