import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export const EXTRACTION_CONFIRMATION_STATUSES = ['ACCEPTED', 'EDITED', 'REJECTED'] as const;
export type ExtractionConfirmationStatus = (typeof EXTRACTION_CONFIRMATION_STATUSES)[number];

@Schema({ collection: 'extraction_confirmations', timestamps: true, versionKey: false })
export class ExtractionConfirmationEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  jobId!: string;

  @Prop({ required: true, trim: true, type: String })
  fieldKey!: string;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  confirmedValue!: unknown | null;

  @Prop({
    enum: [...EXTRACTION_CONFIRMATION_STATUSES],
    required: true,
    type: String,
  })
  status!: ExtractionConfirmationStatus;

  /** Reviewer explanation, especially when the field is REJECTED. */
  @Prop({ default: null, trim: true, type: String })
  reviewerComment!: string | null;

  /** Free-form note accompanying the confirmation decision. */
  @Prop({ default: null, trim: true, type: String })
  notes!: string | null;

  /** Canonical actor field (*UserId convention). No legacy alias needed. */
  @Prop({ required: true, type: String })
  confirmedByUserId!: string;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ExtractionConfirmationDocument = HydratedDocument<ExtractionConfirmationEntity>;
export const ExtractionConfirmationSchema = SchemaFactory.createForClass(
  ExtractionConfirmationEntity,
);
ExtractionConfirmationSchema.index({ jobId: 1, fieldKey: 1 }, { unique: true });
