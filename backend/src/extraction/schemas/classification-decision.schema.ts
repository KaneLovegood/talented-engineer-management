import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { ClassificationResult } from '../extraction.types';

@Schema({ collection: 'classification_decisions', timestamps: true, versionKey: false })
export class ClassificationDecisionEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  jobId!: string;

  @Prop({ required: true, type: String })
  machineResult!: ClassificationResult;

  @Prop({ default: [], type: [SchemaTypes.Mixed] })
  candidates!: Array<{ definitionId: string; achievementTypeId?: string; score: number }>;

  @Prop({ default: null, type: String })
  selectedDefinitionId!: string | null;

  @Prop({ default: null, type: Number })
  selectedDefinitionVersion!: number | null;

  @Prop({ default: null, index: true, type: String })
  selectedAchievementTypeId!: string | null;

  @Prop({ default: 'MACHINE', enum: ['MACHINE', 'HUMAN'], required: true })
  decisionSource!: 'MACHINE' | 'HUMAN';

  @Prop({ default: null, type: String })
  decidedBy!: string | null;

  @Prop({ default: null, type: Date })
  decidedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ClassificationDecisionDocument = HydratedDocument<ClassificationDecisionEntity>;
export const ClassificationDecisionSchema = SchemaFactory.createForClass(
  ClassificationDecisionEntity,
);
