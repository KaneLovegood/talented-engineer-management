import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({ collection: 'program_versions', timestamps: true, versionKey: false })
export class ProgramVersionEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  programId!: string;

  @Prop({ required: true, trim: true })
  versionCode!: string;

  @Prop({ max: 10, min: 1, required: true })
  totalKstnYears!: number;

  @Prop({ required: true, type: [String] })
  scoringRuleSetVersionIds!: string[];

  @Prop({ default: 'DRAFT', enum: ['DRAFT', 'PUBLISHED'], required: true, type: String })
  status!: 'DRAFT' | 'PUBLISHED';

  @Prop({ required: true })
  createdByUserId!: string;
}

export type ProgramVersionDocument = HydratedDocument<ProgramVersionEntity>;
export const ProgramVersionSchema = SchemaFactory.createForClass(ProgramVersionEntity);
ProgramVersionSchema.index({ programId: 1, versionCode: 1 }, { unique: true });
