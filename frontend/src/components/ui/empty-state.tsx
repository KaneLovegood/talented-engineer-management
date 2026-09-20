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
        variant === 'card' && 'rounded-2xl border border-slate-100 bg-white shadow-xs',
        variant === 'dashed' && 'rounded-2xl border border-dashed border-slate-200 bg-slate-50/50',
        className,
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center rounded-2xl bg-slate-100 text-slate-400',
          iconSizeClasses,
        )}
      >
        {icon ?? <Inbox />}
      </div>

      <h3 className={cn('mt-3.5 text-slate-900', titleSizeClasses)}>{title}</h3>

      {description && (
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500 sm:text-sm">
          {description}
        </p>
      )}

      {action && <div className="mt-4 flex items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
