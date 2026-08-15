import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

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

  @Prop({ enum: ['ACCEPTED', 'EDITED', 'REJECTED'], required: true, type: String })
  status!: 'ACCEPTED' | 'EDITED' | 'REJECTED';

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
