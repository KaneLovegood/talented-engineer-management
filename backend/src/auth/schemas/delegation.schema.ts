import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type DelegationDocument = HydratedDocument<DelegationEntity>;

@Schema({ collection: 'delegations', timestamps: true, versionKey: false })
export class DelegationEntity {
  @Prop({ index: true, required: true, trim: true })
  roleAssignmentId!: string;

  @Prop({ index: true, required: true, trim: true })
  userId!: string;

  @Prop({ enum: ['PROGRAM', 'MAJOR'], required: true, index: true, type: String })
  resourceType!: 'PROGRAM' | 'MAJOR';

  @Prop({ index: true, required: true, trim: true })
  resourceId!: string; // e.g. 'FIT_SE_K18' or Major code 'SE'

  @Prop({ type: [String], default: [] })
  permissions!: string[];

  @Prop({ required: true, trim: true })
  delegatedBy!: string;

  @Prop({ default: () => new Date(), required: true })
  validFrom!: Date;

  @Prop()
  validTo?: Date;

  @Prop({
    enum: ['ACTIVE', 'REVOKED', 'EXPIRED'],
    default: 'ACTIVE',
    required: true,
    index: true,
    type: String,
  })
  status!: 'ACTIVE' | 'REVOKED' | 'EXPIRED';

  @Prop({ trim: true })
  reason?: string;
}

export const DelegationSchema = SchemaFactory.createForClass(DelegationEntity);
DelegationSchema.index({ userId: 1, resourceType: 1, resourceId: 1, status: 1 });
DelegationSchema.index({ roleAssignmentId: 1, status: 1 });
