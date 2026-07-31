import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, type HydratedDocument } from 'mongoose';

@Schema({
  collection: 'audit_logs',
  timestamps: { createdAt: true, updatedAt: false },
  versionKey: false,
})
export class ProgramAuditEntity {
  @Prop({ required: true })
  actorUserId!: string;

  @Prop({ required: true })
  actorRole!: string;

  @Prop({ required: true })
  action!: string;

  @Prop({ required: true })
  entityType!: string;

  @Prop({ required: true })
  entityId!: string;

  @Prop({ type: SchemaTypes.Mixed })
  beforeState?: unknown;

  @Prop({ required: true, type: SchemaTypes.Mixed })
  afterState!: unknown;

  @Prop()
  reason?: string;
}

export type ProgramAuditDocument = HydratedDocument<ProgramAuditEntity>;
export const ProgramAuditSchema = SchemaFactory.createForClass(ProgramAuditEntity);
ProgramAuditSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
