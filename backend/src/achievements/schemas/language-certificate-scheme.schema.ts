import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type LanguageCertificateSchemeDocument = HydratedDocument<LanguageCertificateSchemeEntity>;

export const VALUE_TYPES = ['NUMBER', 'BAND', 'LEVEL', 'BOOLEAN'] as const;
export type ValueType = (typeof VALUE_TYPES)[number];

@Schema({ collection: 'language_certificate_schemes', timestamps: true, versionKey: false })
export class LanguageCertificateSchemeEntity {
  @Prop({ required: true, type: String })
  _id!: string;

  /** Deprecated read-only reference. certificateCode is the primary FK. Kept for backward compatibility. */
  @Prop({ default: '', index: true, type: String })
  certificateId?: string; // Reference to LanguageCertificateEntity._id

  /** Primary FK to language_certificates.code (canonical). */
  @Prop({ required: true, uppercase: true, index: true, type: String })
  certificateCode!: string; // IELTS, TOEIC_LR, HSK, TOPIK, JLPT...

  @Prop({ required: true, unique: true, uppercase: true, type: String })
  code!: string; // IELTS_OVERALL, TOEIC_TOTAL_SCORE, HSK_LEVEL, TOPIK_LEVEL, JLPT_LEVEL...

  @Prop({ required: true, type: String })
  name!: string; // Điểm Overall, Tổng điểm TOEIC, Bậc HSK, Bậc TOPIK...

  @Prop({ default: 'NUMBER', enum: [...VALUE_TYPES], required: true, type: String })
  valueType!: ValueType;

  @Prop({ default: null, type: Number })
  minScore?: number | null;

  @Prop({ default: null, type: Number })
  maxScore?: number | null;

  @Prop({ default: null, type: Number })
  step?: number | null;

  @Prop({ default: false, type: Boolean })
  integer?: boolean;

  @Prop({ default: [], type: [String] })
  allowedLevels?: string[]; // e.g. ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5', 'HSK 6'] or ['N5', 'N4', 'N3', 'N2', 'N1']

  @Prop({ default: '', type: String })
  description?: string;

  @Prop({ default: true, type: Boolean })
  isActive!: boolean;
}

export const LanguageCertificateSchemeSchema = SchemaFactory.createForClass(
  LanguageCertificateSchemeEntity,
);
