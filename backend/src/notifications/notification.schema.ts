import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export const NOTIFICATION_TYPES = [
  'CYCLE_OPENED',
  'APPLICATION_SUBMITTED',
  'APPLICATION_RESUBMITTED',
  'APPLICATION_APPROVED',
  'APPLICATION_REJECTED',
  'APPLICATION_NEEDS_SUPPLEMENT',
  'PASSWORD_RESET',
  'STUDENT_ADDED_TO_CLASS',
  'STUDENT_REMOVED_FROM_CLASS',
  'CYCLE_PROPOSAL_SUBMITTED',
  'CYCLE_PROPOSAL_FORWARDED',
  'CYCLE_PROPOSAL_DECIDED_BY_RECTOR',
  'CYCLE_PROPOSAL_RESULT_RETURNED',
  'CYCLE_PROPOSAL_APPROVED_BY_RECTOR',
  'CYCLE_PROPOSAL_REJECTED',
  'CYCLE_PROPOSAL_PUBLISHED',
  'APPLICATION_REMINDER',
  'RULE_SET_ACCESS_REQUESTED',
  'RULE_SET_ACCESS_REVIEWED',
  'RULE_SET_SHARED',
  'CYCLE_RESET_FOR_RULE_SET_EDIT',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_CHANNELS = ['IN_APP', 'EMAIL', 'BOTH'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_DELIVERY_STATUSES = ['PENDING', 'SENT', 'FAILED'] as const;
export type NotificationDeliveryStatus = (typeof NOTIFICATION_DELIVERY_STATUSES)[number];

@Schema({ collection: 'notifications', timestamps: true, versionKey: false })
export class NotificationEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, type: String })
  recipientUserId!: string;

  @Prop({ enum: NOTIFICATION_TYPES, required: true, type: String })
  type!: NotificationType;

  @Prop({ required: true, trim: true, type: String })
  title!: string;

  @Prop({ required: true, trim: true, type: String })
  message!: string;

  @Prop({ default: {}, type: Object })
  data!: Record<string, unknown>;

  @Prop({
    default: 'BOTH',
    enum: NOTIFICATION_CHANNELS,
    required: true,
    type: String,
  })
  channel!: NotificationChannel;

  @Prop({ default: false, type: Boolean })
  read!: boolean;

  @Prop({ default: null, type: Date })
  readAt!: Date | null;

  @Prop({
    default: 'PENDING',
    enum: NOTIFICATION_DELIVERY_STATUSES,
    required: true,
    type: String,
  })
  deliveryStatus!: NotificationDeliveryStatus;

  createdAt!: Date;
  updatedAt!: Date;
}

export type NotificationDocument = HydratedDocument<NotificationEntity>;
export const NotificationSchema = SchemaFactory.createForClass(NotificationEntity);
NotificationSchema.index({ recipientUserId: 1, createdAt: -1 });
NotificationSchema.index({ recipientUserId: 1, read: 1, createdAt: -1 });
// Auto-expire notifications after 365 days to bound collection growth
NotificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 });
