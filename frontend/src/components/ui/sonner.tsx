'use client';

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--success-bg': 'var(--theme-toast-success-bg)',
          '--success-text': 'var(--theme-toast-success-text)',
          '--success-border': 'var(--theme-toast-success-border)',
          '--info-bg': 'var(--theme-toast-info-bg)',
          '--info-text': 'var(--theme-toast-info-text)',
          '--info-border': 'var(--theme-toast-info-border)',
          '--warning-bg': 'var(--theme-toast-warning-bg)',
          '--warning-text': 'var(--theme-toast-warning-text)',
          '--warning-border': 'var(--theme-toast-warning-border)',
          '--error-bg': 'var(--theme-toast-error-bg)',
          '--error-text': 'var(--theme-toast-error-text)',
          '--error-border': 'var(--theme-toast-error-border)',
          '--border-radius': 'var(--radius)',
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: 'cn-toast',
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
