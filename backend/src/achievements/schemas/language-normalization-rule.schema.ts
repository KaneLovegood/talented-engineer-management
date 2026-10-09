import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type LanguageNormalizationRuleDocument = HydratedDocument<LanguageNormalizationRuleEntity>;

export type NormalizationMatchType = 'NUMERIC_RANGE' | 'EXACT_VALUE' | 'LEVEL';

export interface MappingRuleItem {
  id: string;
  targetLevel: string; // e.g. 'A1', 'A2', 'B1', 'B2', 'C1', 'C2' or 'Bậc 1'..'Bậc 6'
  rank: number; // 1, 2, 3, 4, 5, 6
  matchType: NormalizationMatchType;
  minScore?: number;
  maxScore?: number;
  minInclusive?: boolean; // default true [min, max]
  maxInclusive?: boolean; // default true
  exactValue?: string | number;
  matchLevel?: string; // e.g. 'N2', 'HSK 4', 'TOPIK 4'
  description?: string;
}

@Schema({ collection: 'language_normalization_rules', timestamps: true, versionKey: false })
export class LanguageNormalizationRuleEntity {
  @Prop({ required: true, type: String })
  _id!: string;

  /** Deprecated read-only reference. schemeCode is the primary FK. Kept for backward compatibility. */
  @Prop({ default: '', index: true, type: String })
  schemeId!: string; // Reference to LanguageCertificateSchemeEntity._id

  /** Primary FK to language_certificate_schemes.code (canonical). */
  @Prop({ required: true, uppercase: true, index: true, type: String })
  schemeCode!: string; // IELTS_OVERALL, TOEIC_TOTAL, HSK_LEVEL, TOPIK_LEVEL, JLPT_LEVEL...

  /** Rule-set identifier; distinct from the output framework. */
  @Prop({ default: 'CEFR_STANDARDS_2026', index: true, uppercase: true, type: String })
  ruleSetCode!: string; // Framework code e.g. 'CEFR_STANDARDS_2026'

  @Prop({ default: 1, type: Number })
  version!: number;

  /** Output framework, distinct from the rule-set identifier. */
  @Prop({ default: 'CEFR', uppercase: true, index: true, type: String })
  targetFramework!: string; // CEFR, VN6, KSTN_LEVEL

  @Prop({ default: [], type: [Object] })
  rules!: MappingRuleItem[];

  @Prop({ default: () => new Date(), type: Date })
  effectiveFrom!: Date;

  @Prop({ default: null, type: Date })
  effectiveTo?: Date | null;

  @Prop({ default: 'ACTIVE', enum: ['DRAFT', 'ACTIVE', 'ARCHIVED'], index: true, type: String })
  status!: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
}

export const LanguageNormalizationRuleSchema = SchemaFactory.createForClass(
  LanguageNormalizationRuleEntity,
);
