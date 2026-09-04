import * as React from 'react';

import { cn } from '@/lib/utils';

export const textareaClass =
  'w-full rounded-lg border border-[#c4c6d2] bg-white p-3 text-sm text-[#191c1e] outline-none transition placeholder:text-[#747782] focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 disabled:cursor-not-allowed disabled:bg-[#f2f4f7] disabled:text-[#5d5f68]';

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
            'border-[#ba1a1a] hover:border-[#ba1a1a] focus:border-[#ba1a1a] focus:ring-[#ba1a1a]/20',
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);

Textarea.displayName = 'Textarea';
