import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type LanguageDocument = HydratedDocument<LanguageEntity>;

@Schema({ collection: 'languages', timestamps: true, versionKey: false })
export class LanguageEntity {
  @Prop({ required: true, type: String })
  _id!: string;

  /** Canonical business key (FK target for *Code fields). _id mirrors code. */
  @Prop({ required: true, unique: true, uppercase: true, type: String })
  code!: string; // EN, ZH, JA, KO, RU, FR, DE...

  @Prop({ required: true, type: String })
  name!: string; // Tiếng Anh, Tiếng Trung, Tiếng Nhật...

  @Prop({ default: '', type: String })
  description!: string;

  @Prop({ default: true, type: Boolean })
  isActive!: boolean;

  @Prop({ default: 0, type: Number })
  displayOrder!: number;
}

export const LanguageSchema = SchemaFactory.createForClass(LanguageEntity);
