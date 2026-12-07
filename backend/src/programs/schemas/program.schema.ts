import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export const PROGRAM_STATUSES = ['DRAFT', 'ACTIVE', 'INACTIVE'] as const;
export type ProgramStatus = (typeof PROGRAM_STATUSES)[number];

@Schema({ _id: false })
export class EmbeddedProgramClass {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, trim: true, uppercase: true, type: String })
  code!: string;

  @Prop({ required: true, trim: true, type: String })
  name!: string;

  @Prop({ min: 1, required: true, type: Number, validate: Number.isInteger })
  capacity!: number;

  @Prop({ default: null, trim: true, type: String })
  homeroomTeacherName?: string | null;

  @Prop({ default: false, type: Boolean })
  isAnnounced?: boolean;

  @Prop({ default: null, type: Date })
  announcedAt?: Date | null;

  @Prop({ default: () => new Date(), type: Date })
  createdAt?: Date;

  @Prop({ default: () => new Date(), type: Date })
  updatedAt?: Date;
}

export const EmbeddedProgramClassSchema = SchemaFactory.createForClass(EmbeddedProgramClass);

export type ProgramClassRecord = EmbeddedProgramClass & {
  programId: string;
};

export function getProgramClasses(
  program: { _id?: string; classes?: EmbeddedProgramClass[] | null } | null | undefined,
): ProgramClassRecord[] {
  if (!program || !Array.isArray(program.classes)) {
    return [];
  }
  const programId = String(program._id ?? '');
  return program.classes.map((cls) => ({
    ...cls,
    programId,
  }));
}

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

  @Prop({ required: true, trim: true, uppercase: true })
  entryCohortCode!: string;

  @Prop({ min: 2005, required: true })
  entryYear!: number;

  @Prop({ required: false, trim: true, default: '' })
  description?: string;

  @Prop({ default: 0, type: Number })
  allocationRevision!: number;

  @Prop({ default: 1, min: 1, required: true, type: Number })
  talentedEngineerYear!: number;

  @Prop({ enum: [...PROGRAM_STATUSES], required: true, type: String })
  status!: ProgramStatus;

  @Prop({ required: true })
  createdByUserId!: string;

  /** Embedded KSTN classes belonging to this program (replaces `program_classes` collection). */
  @Prop({ default: [], type: [EmbeddedProgramClassSchema] })
  classes!: EmbeddedProgramClass[];

  createdAt!: Date;
  updatedAt!: Date;
}

export type ProgramDocument = HydratedDocument<ProgramEntity>;
export const ProgramSchema = SchemaFactory.createForClass(ProgramEntity);
ProgramSchema.index(
  { majorCode: 1, entryCohortCode: 1 },
  { name: 'programs_major_cohort_unique', unique: true },
);
ProgramSchema.index({ 'classes._id': 1 }, { sparse: true });
