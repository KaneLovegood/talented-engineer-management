import * as React from 'react';

import { cn } from '@/lib/utils';

export interface SelectionCardProps extends Omit<
  React.LabelHTMLAttributes<HTMLLabelElement>,
  'title' | 'onChange'
> {
  type?: 'radio' | 'checkbox';
  checked?: boolean;
  name?: string;
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  onCheckedChange?: (checked: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  badge?: React.ReactNode;
  disabled?: boolean;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
}

export const SelectionCard = React.forwardRef<HTMLLabelElement, SelectionCardProps>(
  (
    {
      className,
      type = 'checkbox',
      checked = false,
      name,
      value,
      onChange,
      onCheckedChange,
      title,
      description,
      badge,
      disabled = false,
      inputProps,
      children,
      ...props
    },
    ref,
  ) => {
    return (
      <label
        ref={ref}
        className={cn(
          'flex items-start justify-between gap-3 rounded-lg border p-3.5 transition-colors select-none',
          disabled ? 'border-line bg-surface-2 cursor-not-allowed opacity-60' : 'cursor-pointer',
          checked
            ? 'border-accent bg-accent-soft/30 shadow-xs'
            : 'border-line bg-surface hover:bg-surface-2',
          className,
        )}
        {...props}
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <input
            type={type}
            name={name}
            value={value}
            checked={checked}
            disabled={disabled}
            onChange={(e) => {
              onChange?.(e);
              onCheckedChange?.(e.target.checked);
            }}
            className={cn(
              'accent-accent mt-0.5 shrink-0',
              type === 'checkbox' ? 'size-4 rounded' : 'size-4',
            )}
            {...inputProps}
          />
          <div className="min-w-0 flex-1">
            {title ? (
              <span className="text-fg block truncate text-sm font-semibold">{title}</span>
            ) : null}
            {description ? (
              <span className="text-fg-muted mt-0.5 block text-xs leading-relaxed">
                {description}
              </span>
            ) : null}
            {children}
          </div>
        </div>
        {badge ? <div className="shrink-0">{badge}</div> : null}
      </label>
    );
  },
);

SelectionCard.displayName = 'SelectionCard';
