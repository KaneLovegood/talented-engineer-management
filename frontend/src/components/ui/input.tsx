import * as React from 'react';

import { setupNumberInputWheel } from '@/lib/number-input-wheel';
import { cn } from '@/lib/utils';

export const fieldClass =
  'h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm font-normal text-fg outline-none transition placeholder:text-fg-subtle hover:border-slate-400/80 focus:border-accent focus:ring-1 focus:ring-accent/25 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-fg-subtle';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean | string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, type, ...props }, ref) => {
    const inputRef = React.useRef<HTMLInputElement | null>(null);

    React.useEffect(() => {
      if (type === 'number') {
        return setupNumberInputWheel(inputRef.current);
      }
    }, [type]);

    return (
      <input
        type={type}
        className={cn(
          fieldClass,
          Boolean(error) &&
            'border-danger hover:border-danger focus:border-danger focus:ring-danger/25 focus:ring-1',
          className,
        )}
        ref={(node) => {
          inputRef.current = node;
          if (typeof ref === 'function') {
            ref(node);
          } else if (ref) {
            (ref as React.MutableRefObject<HTMLInputElement | null>).current = node;
          }
        }}
        {...props}
      />
    );
  },
);

Input.displayName = 'Input';
