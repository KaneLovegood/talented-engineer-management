import type { NotificationDocument } from '../notification.schema';
import type { NotificationResponse } from '../notification.types';

export function toNotificationResponse(doc: NotificationDocument): NotificationResponse {
  const createdAt = doc?.createdAt
    ? new Date(doc.createdAt).toISOString()
    : new Date().toISOString();
  return {
    createdAt,
    data: doc?.data ?? {},
    id: doc?._id ?? '',
    message: doc?.message ?? '',
    read: Boolean(doc?.read),
    readAt: doc?.readAt ? new Date(doc.readAt).toISOString() : null,
    title: doc?.title ?? '',
    type: doc?.type,
  };
}
