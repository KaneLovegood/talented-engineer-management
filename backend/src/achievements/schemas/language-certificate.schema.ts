import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type LanguageCertificateDocument = HydratedDocument<LanguageCertificateEntity>;

@Schema({ collection: 'language_certificates', timestamps: true, versionKey: false })
export class LanguageCertificateEntity {
  @Prop({ required: true, type: String })
  _id!: string;

  /** Deprecated read-only reference. languageCode is the primary FK. Kept for backward compatibility. */
  @Prop({ default: '', index: true, type: String })
  languageId?: string; // Reference to LanguageEntity._id

  /** Primary FK to languages.code (canonical). */
  @Prop({ required: true, uppercase: true, index: true, type: String })
  languageCode!: string; // EN, ZH, JA, KO, RU...

  @Prop({ required: true, unique: true, uppercase: true, type: String })
  code!: string; // IELTS, TOEIC_LR, HSK, TOPIK, JLPT...

  @Prop({ required: true, type: String })
  name!: string; // IELTS Academic, TOEIC Nghe & Đọc, HSK...

  @Prop({ default: '', type: String })
  issuer!: string; // IDP/BC, ETS, Hanban, NIIED, Japan Foundation...

  @Prop({ default: '', type: String })
  description!: string;

  @Prop({ default: true, type: Boolean })
  isActive!: boolean;

  @Prop({ default: 0, type: Number })
  displayOrder!: number;
}

export const LanguageCertificateSchema = SchemaFactory.createForClass(LanguageCertificateEntity);
