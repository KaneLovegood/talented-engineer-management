'use client';

import { Check, CheckCircle2 } from 'lucide-react';
import React from 'react';

import type { ActiveCycleCriterion } from '@/features/achievements/types/achievement.types';
import { cn } from '@/lib/utils';

interface CriterionStatusBadgeProps {
  criterion: ActiveCycleCriterion;
  disabled: boolean;
  isSelected: boolean;
  selectedCount: number;
  isMobile?: boolean;
  className?: string;
}

export function CriterionStatusBadge({
  criterion,
  disabled,
  isSelected,
  selectedCount,
  isMobile = false,
  className = '',
}: CriterionStatusBadgeProps) {
  const baseClasses = cn(
    'inline-flex items-center gap-1 font-medium whitespace-nowrap select-none',
    isMobile
      ? 'rounded px-1.5 py-0.5 text-[10px] leading-none'
      : 'rounded-md px-2.5 py-0.5 text-xs font-semibold',
    className,
  );

  if (!criterion.requiresStudentSelection) {
    return (
      <span className={cn(baseClasses, 'border border-emerald-200 bg-emerald-50 text-emerald-700')}>
        <CheckCircle2 className={isMobile ? 'size-2.5' : 'size-3.5'} />
        <span>Dữ liệu từ IUH</span>
      </span>
    );
  }

  if (isSelected) {
    return (
      <span className={cn(baseClasses, 'bg-accent shadow-3xs text-white')}>
        <Check className={isMobile ? 'size-2.5' : 'size-3.5'} strokeWidth={3} />
        <span>
          {disabled ? 'Đã đính kèm' : 'Đã khai báo'} ({selectedCount})
        </span>
      </span>
    );
  }

  if (disabled) {
    return (
      <span
        className={cn(
          baseClasses,
          criterion.isMandatory
            ? 'border border-rose-200 bg-rose-50 text-rose-700'
            : 'border border-slate-200 bg-slate-100 text-slate-500',
        )}
      >
        {criterion.isMandatory ? 'Chưa khai báo (bắt buộc)' : 'Chưa khai báo'}
      </span>
    );
  }

  if (criterion.isMandatory) {
    return (
      <span
        className={cn(baseClasses, 'border border-rose-200 bg-rose-50 font-semibold text-rose-700')}
      >
        Chưa khai báo
      </span>
    );
  }

  return (
    <span className={cn(baseClasses, 'border border-slate-200 bg-slate-100 text-slate-600')}>
      Chưa khai báo
    </span>
  );
}
