import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({ collection: 'scoring_audits', versionKey: false })
export class ScoringAuditEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;
  @Prop({ required: true, type: String })
  actorId!: string;
  @Prop({ enum: ['CREATE', 'UPDATE', 'DELETE', 'CLONE', 'PUBLISH'], required: true })
  action!: string;
  @Prop({ required: true, type: String })
  entityType!: string;
  @Prop({ index: true, required: true, type: String })
  entityId!: string;
  @Prop({ default: {}, type: Object })
  details!: Record<string, unknown>;
  @Prop({ default: Date.now, index: true })
  createdAt!: Date;
}

export type ScoringAuditDocument = HydratedDocument<ScoringAuditEntity>;
export const ScoringAuditSchema = SchemaFactory.createForClass(ScoringAuditEntity);
