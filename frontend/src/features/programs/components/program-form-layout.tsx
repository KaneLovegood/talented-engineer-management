import React from 'react';

import { cn } from '@/lib/utils';

export interface ProgramFormSectionProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function ProgramFormSection({
  title,
  description,
  actions,
  children,
  className,
}: ProgramFormSectionProps) {
  return (
    <section
      className={cn(
        'rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:p-4',
        className,
      )}
    >
      <header className="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div>
          <h2 className="text-xs font-bold tracking-wider text-slate-700 uppercase sm:text-[13px]">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-[11px] text-slate-400">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
      </header>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export interface ProgramReadOnlyFieldProps {
  label: string;
  value?: React.ReactNode;
  hint?: string;
  className?: string;
}

export function ProgramReadOnlyField({ label, value, hint, className }: ProgramReadOnlyFieldProps) {
  return (
    <div className={cn('space-y-1', className)}>
      <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
        {label}
      </span>
      <div className="bg-bg min-h-9 rounded-md border border-slate-200/80 px-3 py-1.5 text-xs font-medium text-slate-900">
        {value ?? <span className="font-normal text-slate-400 italic">Chưa có thông tin</span>}
      </div>
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

export interface ProgramSummaryBarProps {
  icon?: React.ReactNode;
  content: React.ReactNode;
  className?: string;
}

export function ProgramSummaryBar({ icon, content, className }: ProgramSummaryBarProps) {
  return (
    <div
      className={cn(
        'border-accent-line bg-accent-soft text-accent flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs',
        className,
      )}
    >
      {icon && <div className="shrink-0">{icon}</div>}
      <div className="min-w-0 flex-1 font-medium">{content}</div>
    </div>
  );
}

export interface ProgramStatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: string;
  variant?: 'pill' | 'dot';
  className?: string;
}

export const ProgramStatusBadge = React.forwardRef<HTMLSpanElement, ProgramStatusBadgeProps>(
  function ProgramStatusBadge({ status, variant = 'pill', className, ...props }, ref) {
    const isDraft = status === 'DRAFT';
    const isActive = status === 'ACTIVE';

    let label = 'Tạm dừng';
    let badgeColor = 'border border-amber-300/80 bg-amber-50 text-amber-900';
    let dotColor = 'bg-amber-500';

    if (isActive) {
      label = 'Đang hoạt động';
      badgeColor = 'border border-emerald-300/80 bg-emerald-50 text-emerald-900';
      dotColor = 'bg-emerald-500';
    } else if (isDraft) {
      label = 'Bản nháp';
      badgeColor = 'border border-slate-300/80 bg-slate-100 text-slate-700';
      dotColor = 'bg-slate-400';
    }

    if (variant === 'dot') {
      return (
        <span
          ref={ref}
          className={cn(
            'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-slate-700',
            className,
          )}
          {...props}
        >
          <span className={cn('size-1.5 rounded-full', dotColor)} />
          {label}
        </span>
      );
    }

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
          badgeColor,
          className,
        )}
        {...props}
      >
        <span className={cn('size-1.5 rounded-full', dotColor)} />
        {label}
      </span>
    );
  },
);
