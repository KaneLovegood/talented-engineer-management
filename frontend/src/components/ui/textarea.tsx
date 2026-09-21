import * as React from 'react';

import { cn } from '@/lib/utils';

export const textareaClass =
  'w-full rounded-lg border border-line bg-surface p-3 text-sm text-fg outline-none transition placeholder:text-fg-subtle focus:border-accent focus:ring-3 focus:ring-surface-tint/20 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-fg-subtle';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean | string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          textareaClass,
          Boolean(error) &&
            'border-danger hover:border-danger focus:border-danger focus:ring-danger/20',
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);

Textarea.displayName = 'Textarea';
