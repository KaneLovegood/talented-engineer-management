import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_DELIVERY_STATUSES,
  NOTIFICATION_TYPES,
  type NotificationChannel,
  type NotificationDeliveryStatus,
  type NotificationType,
} from './notification.schema';

export {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_DELIVERY_STATUSES,
  NOTIFICATION_TYPES,
  type NotificationChannel,
  type NotificationDeliveryStatus,
  type NotificationType,
};

export interface NotificationResponseData {
  cycleId?: string;
  applicationId?: string;
  score?: number;
  result?: string;
  facultyCode?: string;
  majorCode?: string;
  programName?: string;
  cycleName?: string;
  studentName?: string;
  [key: string]: unknown;
}

export interface NotificationResponse {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  data: NotificationResponseData;
  read: boolean;
  createdAt: string;
  readAt: string | null;
}

export interface CreateNotificationInput {
  recipientUserId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  channel?: NotificationChannel;
}
