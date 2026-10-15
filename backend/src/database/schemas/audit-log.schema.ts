import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({
  collection: 'audit_logs',
  timestamps: { createdAt: true, updatedAt: false },
  versionKey: false,
})
export class AuditLogEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  /** Canonical actor field (*UserId convention) for audit_logs. */
  @Prop({ index: true, required: true, type: String })
  actorUserId!: string;

  @Prop({ required: true, trim: true, type: String })
  actorRole!: string;

  @Prop({ required: true, trim: true, type: String })
  action!: string;

  @Prop({ index: true, required: true, trim: true, type: String })
  entityType!: string;

  @Prop({ index: true, required: true, type: String })
  entityId!: string;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  beforeState!: unknown | null;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  afterState!: unknown | null;

  @Prop({ default: null, trim: true, type: String })
  reason!: string | null;

  @Prop({ default: {}, type: SchemaTypes.Mixed })
  metadata!: Record<string, unknown>;

  createdAt!: Date;
}

export type AuditLogDocument = HydratedDocument<AuditLogEntity>;
export const AuditLogSchema = SchemaFactory.createForClass(AuditLogEntity);
AuditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
AuditLogSchema.index({ actorUserId: 1, createdAt: -1 });
