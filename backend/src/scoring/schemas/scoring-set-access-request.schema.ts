import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export type ScoringAccessRequestType = 'EDIT' | 'COMMENT';
export type ScoringAccessRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

@Schema({ collection: 'scoring_set_access_requests', timestamps: true, versionKey: false })
export class ScoringRuleSetAccessRequestEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  ruleSetId!: string;

  @Prop({ index: true, required: true, type: String })
  requesterId!: string;

  @Prop({ index: true, required: true, trim: true, type: String })
  requesterCode!: string;

  @Prop({ lowercase: true, required: true, trim: true, type: String })
  requesterEmail!: string;

  @Prop({ required: true, trim: true, type: String })
  requesterName!: string;

  @Prop({ enum: ['EDIT', 'COMMENT'], required: true, type: String })
  requestType!: ScoringAccessRequestType;

  @Prop({ default: '', trim: true, type: String })
  note!: string;

  @Prop({
    default: 'PENDING',
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    index: true,
    type: String,
  })
  status!: ScoringAccessRequestStatus;

  @Prop({ default: null, type: String })
  reviewedBy!: string | null;

  @Prop({ default: null, type: Date })
  reviewedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ScoringRuleSetAccessRequestDocument =
  HydratedDocument<ScoringRuleSetAccessRequestEntity>;
export const ScoringRuleSetAccessRequestSchema = SchemaFactory.createForClass(
  ScoringRuleSetAccessRequestEntity,
);

ScoringRuleSetAccessRequestSchema.index({ ruleSetId: 1, status: 1 });
ScoringRuleSetAccessRequestSchema.index({ ruleSetId: 1, requesterId: 1, status: 1 });
