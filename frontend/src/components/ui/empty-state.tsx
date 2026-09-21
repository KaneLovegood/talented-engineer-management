import { Inbox } from 'lucide-react';
import React from 'react';

import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  variant?: 'default' | 'card' | 'dashed';
  size?: 'sm' | 'default' | 'lg';
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
  variant = 'default',
  size = 'default',
}: EmptyStateProps) {
  const iconSizeClasses = {
    sm: 'size-10 [&_svg]:size-5',
    default: 'size-12 [&_svg]:size-6',
    lg: 'size-16 [&_svg]:size-8',
  }[size];

  const titleSizeClasses = {
    sm: 'text-sm font-semibold',
    default: 'text-base font-bold',
    lg: 'text-lg font-bold',
  }[size];

  return (
    <div
      data-slot="empty-state"
      className={cn(
        'flex flex-col items-center justify-center text-center',
        size === 'sm' && 'p-6',
        size === 'default' && 'p-10',
        size === 'lg' && 'p-16',
        variant === 'card' && 'border-line bg-surface rounded-2xl border shadow-xs',
        variant === 'dashed' && 'border-line bg-surface-2/50 rounded-2xl border border-dashed',
        className,
      )}
    >
      <div
        className={cn(
          'bg-surface-2 text-fg-subtle flex items-center justify-center rounded-2xl',
          iconSizeClasses,
        )}
      >
        {icon ?? <Inbox />}
      </div>

      <h3 className={cn('text-fg mt-3.5', titleSizeClasses)}>{title}</h3>

      {description && (
        <p className="text-fg-muted mt-1.5 max-w-sm text-xs leading-relaxed sm:text-sm">
          {description}
        </p>
      )}

      {action && <div className="mt-4 flex items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
