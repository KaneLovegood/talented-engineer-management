import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

@Schema({ collection: 'program_versions', timestamps: true, versionKey: false })
export class ProgramVersionEntity {
  @Prop({ index: true, required: true, type: Types.ObjectId })
  programId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  versionCode!: string;

  @Prop({ max: 2100, min: 2000, required: true })
  cohortYear!: number;

  @Prop({ max: 10, min: 1, required: true })
  totalKstnYears!: number;

  @Prop({ required: true, type: [Types.ObjectId] })
  criteriaProfileIds!: Types.ObjectId[];

  @Prop({ default: [], type: [String] })
  scoringRuleSetVersionIds!: string[];

  @Prop({ default: 'DRAFT', enum: ['DRAFT', 'PUBLISHED'], required: true })
  status!: 'DRAFT' | 'PUBLISHED';

  @Prop({ required: true })
  createdByUserId!: string;
}

export type ProgramVersionDocument = HydratedDocument<ProgramVersionEntity>;
export const ProgramVersionSchema = SchemaFactory.createForClass(ProgramVersionEntity);
ProgramVersionSchema.index({ programId: 1, versionCode: 1 }, { unique: true });
