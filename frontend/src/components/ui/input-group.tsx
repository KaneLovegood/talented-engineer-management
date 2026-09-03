import * as React from 'react';

import { cn } from '@/lib/utils';

export interface InputGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  error?: boolean | string;
  disabled?: boolean;
}

export const InputGroup = React.forwardRef<HTMLDivElement, InputGroupProps>(
  ({ className, error, disabled, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'flex h-10 w-full overflow-hidden rounded-lg border border-[#c4c6d2] bg-white transition focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20',
          Boolean(error) &&
            'border-[#ba1a1a] focus-within:border-[#ba1a1a] focus-within:ring-[#ba1a1a]/20 hover:border-[#ba1a1a]',
          disabled && 'cursor-not-allowed bg-[#f2f4f7] text-[#5d5f68]',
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
          'flex shrink-0 items-center bg-[#f7f9fc] px-3 text-sm font-semibold text-[#002b6b] select-none',
          position === 'prefix' ? 'border-r border-[#c4c6d2]' : 'border-l border-[#c4c6d2]',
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
          'min-w-0 flex-1 bg-transparent px-3 text-sm text-[#191c1e] outline-none placeholder:text-[#747782] disabled:cursor-not-allowed disabled:text-[#5d5f68]',
          className,
        )}
        {...props}
      />
    );
  },
);

InputGroupInput.displayName = 'InputGroupInput';
