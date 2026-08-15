import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, Types } from 'mongoose';

export const PROGRAM_STATUSES = ['DRAFT', 'ACTIVE', 'INACTIVE'] as const;
export type ProgramStatus = (typeof PROGRAM_STATUSES)[number];

@Schema({ collection: 'programs', timestamps: true, versionKey: false })
export class ProgramEntity {
  @Prop({ required: true, trim: true, uppercase: true, unique: true })
  code!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ index: true, required: true, trim: true, uppercase: true })
  majorCode!: string;

  @Prop({ index: true, required: true, trim: true, uppercase: true })
  facultyCode!: string;

  @Prop({ required: false, trim: true, default: '' })
  description?: string;

  @Prop({ enum: [...PROGRAM_STATUSES], required: true })
  status!: ProgramStatus;

  @Prop({ type: Types.ObjectId })
  currentVersionId?: Types.ObjectId;

  @Prop({ required: true })
  createdByUserId!: string;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ProgramDocument = HydratedDocument<ProgramEntity>;
export const ProgramSchema = SchemaFactory.createForClass(ProgramEntity);
