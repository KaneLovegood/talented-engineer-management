import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export const PROGRAM_STATUSES = ['DRAFT', 'ACTIVE', 'INACTIVE'] as const;
export type ProgramStatus = (typeof PROGRAM_STATUSES)[number];

@Schema({ collection: 'programs', timestamps: true, versionKey: false })
export class ProgramEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, trim: true, uppercase: true, unique: true })
  code!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ index: true, required: true, trim: true, uppercase: true })
  majorCode!: string;

  @Prop({ index: true, required: true, trim: true, uppercase: true })
  facultyCode!: string;

  @Prop({ immutable: true, required: true, trim: true, uppercase: true })
  entryCohortCode!: string;

  @Prop({ immutable: true, min: 2005, required: true })
  entryYear!: number;

  @Prop({ required: false, trim: true, default: '' })
  description?: string;

  @Prop({ default: null, min: 1, type: Number })
  studentsPerClass!: number | null;

  @Prop({ default: 1, min: 1, required: true, type: Number })
  talentedEngineerYear!: number;

  @Prop({ enum: [...PROGRAM_STATUSES], required: true, type: String })
  status!: ProgramStatus;

  @Prop({ default: null, type: Date })
  archivedAt!: Date | null;

  @Prop({ type: String })
  currentVersionId?: string;

  @Prop({ required: true })
  createdByUserId!: string;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ProgramDocument = HydratedDocument<ProgramEntity>;
export const ProgramSchema = SchemaFactory.createForClass(ProgramEntity);
ProgramSchema.index(
  { majorCode: 1, entryCohortCode: 1 },
  { name: 'programs_major_cohort_unique', unique: true },
);
