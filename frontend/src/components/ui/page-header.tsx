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
}: PageHeaderProps) {
  return (
    <div className={cn('border-b border-slate-200/80 pb-3', className)}>
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          {backButton}
          {Icon && (
            <div className="bg-accent/10 text-accent grid size-8 shrink-0 place-items-center rounded-lg">
              <Icon className="size-4" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-accent text-base font-bold sm:text-lg">{title}</h1>
              {badge}
            </div>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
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
