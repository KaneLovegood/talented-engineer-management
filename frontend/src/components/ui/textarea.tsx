import * as React from 'react';

import { cn } from '@/lib/utils';

export const textareaClass =
  'w-full rounded-lg border border-line bg-surface p-3 text-sm font-normal text-fg outline-none transition placeholder:text-fg-subtle hover:border-slate-400/80 focus:border-accent focus:ring-1 focus:ring-accent/25 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-fg-subtle';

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
            'border-danger hover:border-danger focus:border-danger focus:ring-danger/25 focus:ring-1',
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);

Textarea.displayName = 'Textarea';
