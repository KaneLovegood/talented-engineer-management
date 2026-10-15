import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({ collection: 'program_classes', timestamps: true, versionKey: false })
export class ProgramClassEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, trim: true, uppercase: true, type: String })
  code!: string;

  @Prop({ required: true, trim: true, type: String })
  name!: string;

  @Prop({ min: 1, required: true, type: Number, validate: Number.isInteger })
  capacity!: number;

  @Prop({ index: true, required: true, type: String })
  programId!: string;

  @Prop({ default: false, type: Boolean })
  isAnnounced?: boolean;

  @Prop({ type: Date })
  announcedAt?: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ProgramClassDocument = HydratedDocument<ProgramClassEntity>;
export const ProgramClassSchema = SchemaFactory.createForClass(ProgramClassEntity);
ProgramClassSchema.index({ programId: 1, code: 1 }, { unique: true });
