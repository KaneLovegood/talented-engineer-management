import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { ExtractedField, OcrOutput } from '../extraction.types';

@Schema({ collection: 'extraction_results', timestamps: true, versionKey: false })
export class ExtractionResultEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String, unique: true })
  jobId!: string;

  @Prop({ required: true, type: String })
  fileId!: string;

  @Prop({ default: [], type: [SchemaTypes.Mixed] })
  fields!: ExtractedField[];

  @Prop({ default: [], type: [String] })
  warnings!: string[];

  @Prop({ default: null, max: 1, min: 0, type: Number })
  overallConfidence!: number | null;

  @Prop({ default: () => ({ pages: [], truncated: false }), type: SchemaTypes.Mixed })
  ocrOutput!: OcrOutput;

  @Prop({ required: true, trim: true, type: String })
  pipelineVersion!: string;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ExtractionResultDocument = HydratedDocument<ExtractionResultEntity>;
export const ExtractionResultSchema = SchemaFactory.createForClass(ExtractionResultEntity);
