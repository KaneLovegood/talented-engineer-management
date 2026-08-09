"use client";

import { toast, type ExternalToast } from "sonner";

import {
  getApiErrorMessage,
  type ApiErrorMessageOptions,
} from "@/lib/api-error";

const DEFAULT_DURATION = 4_500;

type NotificationOptions = ExternalToast;

export const notification = {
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
};

interface NotifyApiErrorOptions extends ApiErrorMessageOptions {
  id?: string | number;
}

export function notifyApiError(
  error: unknown,
  options: NotifyApiErrorOptions = {},
): string | number {
  const { id, ...messageOptions } = options;

  if (process.env.NODE_ENV !== "production") {
    console.error("API operation failed", error);
  }

  return notification.error(getApiErrorMessage(error, messageOptions), { id });
}
