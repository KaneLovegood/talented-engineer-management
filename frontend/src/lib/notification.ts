'use client';

import { type ExternalToast, toast } from 'sonner';

import { type ApiErrorMessageOptions, getApiErrorMessage } from '@/lib/api-error';

import { NOTIFICATION_MESSAGES } from './notifications/notification-messages';

const DEFAULT_DURATION = 4_500;

export type NotificationOptions = ExternalToast;

export { NOTIFICATION_MESSAGES };

export const notification = {
  messages: NOTIFICATION_MESSAGES,

  dismiss(id?: string | number) {
    toast.dismiss(id);
  },

  error(message: string, options?: NotificationOptions) {
    return toast.error(message, { duration: DEFAULT_DURATION, ...options });
  },

  info(message: string, options?: NotificationOptions) {
    return toast.info(message, { duration: DEFAULT_DURATION, ...options });
  },

  loading(message: string, options?: NotificationOptions) {
    return toast.loading(message, options);
  },

  success(message: string, options?: NotificationOptions) {
    return toast.success(message, { duration: DEFAULT_DURATION, ...options });
  },

  warning(message: string, options?: NotificationOptions) {
    return toast.warning(message, { duration: DEFAULT_DURATION, ...options });
  },

  promise<T>(
    promise: Promise<T>,
    data: {
      loading: string;
      success: string | ((data: T) => string);
      error: string | ((error: unknown) => string);
    },
    options?: NotificationOptions,
  ) {
    return toast.promise(promise, {
      duration: DEFAULT_DURATION,
      ...options,
      loading: data.loading,
      success: data.success,
      error: data.error,
    });
  },

  actionSuccess(
    action: 'create' | 'update' | 'delete' | 'save' | 'publish' | 'archive',
    targetName?: string,
    options?: NotificationOptions,
  ) {
    const target = targetName ? ` ${targetName}` : '';
    let msg: string;
    switch (action) {
      case 'create':
        msg = `Tạo mới${target} thành công.`;
        break;
      case 'update':
        msg = `Cập nhật${target} thành công.`;
        break;
      case 'delete':
        msg = `Đã xóa${target} thành công.`;
        break;
      case 'save':
        msg = `Đã lưu${target} thành công.`;
        break;
      case 'publish':
        msg = `Đã ban hành${target} thành công.`;
        break;
      case 'archive':
        msg = `Đã lưu trữ${target} thành công.`;
        break;
      default:
        msg = `Thao tác${target} thành công.`;
    }
    return notification.success(msg, options);
  },
};

export interface NotifyApiErrorOptions extends ApiErrorMessageOptions {
  id?: string | number;
}

export function notifyApiError(
  error: unknown,
  options: NotifyApiErrorOptions = {},
): string | number {
  const { id, ...messageOptions } = options;

  if (process.env.NODE_ENV !== 'production') {
    console.error('API operation failed', error);
  }

  return notification.error(getApiErrorMessage(error, messageOptions), { id });
}
