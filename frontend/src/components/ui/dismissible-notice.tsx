'use client';

import { X } from 'lucide-react';
import { Children, type ComponentProps, isValidElement, type ReactNode, useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type DismissibleNoticeProps = ComponentProps<'div'> & {
  /** Identify a new notification or entity even when its message stays the same. */
  dismissKey?: string | number;
  onDismiss?: () => void;
  closeLabel?: string;
};

function messageText(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => {
      if (typeof child === 'string' || typeof child === 'number') {
        return String(child);
      }
      if (isValidElement<{ children?: ReactNode }>(child)) {
        return messageText(child.props.children);
      }
      return '';
    })
    .join('\n');
}

/** Inline feedback that can be dismissed without changing the underlying domain state. */
export function DismissibleNotice({
  children,
  className,
  dismissKey,
  onDismiss,
  closeLabel = 'Đóng thông báo',
  role = 'status',
  ...props
}: DismissibleNoticeProps) {
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const noticeKey = JSON.stringify([dismissKey, role, messageText(children)]);

  if (dismissedKey === noticeKey) {
    return null;
  }

  return (
    <div
      {...props}
      role={role}
      data-slot="dismissible-notice"
      className={cn(className, 'relative min-h-12 min-w-0 pe-14! [overflow-wrap:anywhere]')}
    >
      {children}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={closeLabel}
        title={closeLabel}
        className="absolute end-1 top-1 size-10 rounded-full text-current hover:bg-black/8 hover:text-current focus-visible:ring-2 focus-visible:ring-current dark:hover:bg-white/10"
        onClick={(event) => {
          event.stopPropagation();
          setDismissedKey(noticeKey);
          onDismiss?.();
        }}
      >
        <X aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}
