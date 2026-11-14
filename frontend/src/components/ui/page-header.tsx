'use client';

import type { LucideIcon } from 'lucide-react';
import React from 'react';

import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  icon?: LucideIcon;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  backButton?: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  actionsClassName?: string;
  titleClassName?: string;
}

export function PageHeader({
  icon: Icon,
  title,
  subtitle,
  backButton,
  badge,
  actions,
  children,
  className,
  actionsClassName,
  titleClassName,
}: PageHeaderProps) {
  return (
    <div className={cn('pb-3 sm:pb-4', className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-2.5 sm:items-center sm:gap-3.5">
          {backButton && <div className="mt-0.5 shrink-0 sm:mt-0">{backButton}</div>}
          {Icon && (
            <div
              className={cn(
                'bg-accent/10 text-accent size-9 shrink-0 place-items-center rounded-xl',
                backButton ? 'hidden sm:grid' : 'grid',
              )}
            >
              <Icon className="size-4.5" />
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-1 sm:space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1
                data-appearance-heading
                className={cn(
                  'text-accent text-lg leading-tight font-bold tracking-tight sm:text-xl',
                  titleClassName,
                )}
              >
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && (
              <div className="text-xs leading-5 text-slate-500 sm:text-sm">{subtitle}</div>
            )}
          </div>
        </div>
        {(actions || children) && (
          <div
            className={cn(
              'flex w-full shrink-0 flex-wrap items-center justify-end gap-2 sm:w-auto sm:gap-2.5',
              actionsClassName,
            )}
          >
            {actions}
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
