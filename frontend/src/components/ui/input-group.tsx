import * as React from 'react';

import { setupNumberInputWheel } from '@/lib/number-input-wheel';
import { cn } from '@/lib/utils';

export interface InputGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  error?: boolean | string;
  disabled?: boolean;
}

export const InputGroup = React.forwardRef<HTMLDivElement, InputGroupProps>(
  ({ className, error, disabled, children, ...props }, ref) => {
    const groupRef = React.useRef<HTMLDivElement | null>(null);

    React.useEffect(() => {
      return setupNumberInputWheel(groupRef.current);
    }, []);

    return (
      <div
        ref={(node) => {
          groupRef.current = node;
          if (typeof ref === 'function') {
            ref(node);
          } else if (ref) {
            (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
          }
        }}
        className={cn(
          'border-line bg-surface focus-within:border-accent focus-within:ring-accent/25 flex h-10 w-full overflow-hidden rounded-lg border transition focus-within:ring-1 hover:border-slate-400/80',
          Boolean(error) &&
            'border-danger focus-within:border-danger focus-within:ring-danger/25 hover:border-danger',
          disabled && 'bg-surface-2 text-fg-subtle cursor-not-allowed',
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);

InputGroup.displayName = 'InputGroup';

export interface InputAddonProps extends React.HTMLAttributes<HTMLSpanElement> {
  position?: 'prefix' | 'suffix';
}

export const InputAddon = React.forwardRef<HTMLSpanElement, InputAddonProps>(
  ({ className, position = 'prefix', children, ...props }, ref) => {
    return (
      <span
        ref={ref}
        aria-hidden="true"
        className={cn(
          'bg-surface-2 text-accent flex shrink-0 items-center px-3 text-sm font-medium select-none',
          position === 'prefix' ? 'border-line border-r' : 'border-line border-l',
          className,
        )}
        {...props}
      >
        {children}
      </span>
    );
  },
);

InputAddon.displayName = 'InputAddon';

export interface InputGroupInputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

export const InputGroupInput = React.forwardRef<HTMLInputElement, InputGroupInputProps>(
  ({ className, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          'text-fg placeholder:text-fg-subtle disabled:text-fg-subtle min-w-0 flex-1 bg-transparent px-3 text-sm outline-none disabled:cursor-not-allowed',
          className,
        )}
        {...props}
      />
    );
  },
);

InputGroupInput.displayName = 'InputGroupInput';
