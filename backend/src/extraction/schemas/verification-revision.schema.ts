import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export interface FieldCorrection {
  fieldKey: string;
  originalValue: unknown | null;
  correctedValue: unknown | null;
  reason?: string;
}

@Schema({ collection: 'verification_revisions', timestamps: true, versionKey: false })
export class VerificationRevisionEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  jobId!: string;

  @Prop({ required: true, type: Number })
  revisionNumber!: number;

  @Prop({ default: [], type: [SchemaTypes.Mixed] })
  corrections!: FieldCorrection[];

  @Prop({ required: true, type: String })
  revisedBy!: string;

  @Prop({ default: null, type: String })
  notes!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type VerificationRevisionDocument = HydratedDocument<VerificationRevisionEntity>;
export const VerificationRevisionSchema = SchemaFactory.createForClass(VerificationRevisionEntity);
VerificationRevisionSchema.index({ jobId: 1, revisionNumber: 1 }, { unique: true });
