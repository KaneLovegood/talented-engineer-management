'use client';

import { Award, GraduationCap, Sparkles } from 'lucide-react';

import type { AttributeFieldType } from '@/features/achievements/types/achievement.types';
import type { PublicationScope } from '@/features/scoring/types/scoring.types';

export const inputClass =
  'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-fg outline-none transition hover:border-slate-300 focus:border-accent focus:ring-1 focus:ring-accent/25';

export const labelClass = 'mb-1.5 block text-xs font-bold text-slate-700 uppercase tracking-wider';

export function getScopeBadge(scope: PublicationScope) {
  switch (scope) {
    case 'SCHOOL_WIDE':
      return {
        label: 'Toàn trường',
        className: 'bg-purple-50 text-purple-700 border-purple-200/80',
      };
    case 'DEPARTMENT':
      return {
        label: 'Cấp Khoa',
        className: 'bg-blue-50 text-blue-700 border-blue-200/80',
      };
    case 'SECTOR':
      return {
        label: 'Cấp Ngành',
        className: 'bg-amber-50 text-amber-800 border-amber-200/80',
      };
  }
}

export function getCategoryInfo(category: 'ACADEMIC' | 'PERSONAL_ACHIEVEMENT' | 'OTHER') {
  switch (category) {
    case 'ACADEMIC':
      return {
        label: 'Học tập & Điểm số',
        icon: GraduationCap,
        badgeClass: 'text-accent bg-accent-soft border-accent-line',
        iconBg: 'bg-accent-soft text-accent',
      };
    case 'PERSONAL_ACHIEVEMENT':
      return {
        label: 'Thành tích & Khen thưởng',
        icon: Award,
        badgeClass: 'text-amber-700 bg-amber-50 border-amber-200',
        iconBg: 'bg-amber-50 text-amber-600',
      };
    case 'OTHER':
    default:
      return {
        label: 'Hoạt động khác',
        icon: Sparkles,
        badgeClass: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        iconBg: 'bg-emerald-50 text-emerald-600',
      };
  }
}

export function getFieldTypeLabel(type: AttributeFieldType): string {
  switch (type) {
    case 'select':
      return 'Danh sách lựa chọn';
    case 'number':
      return 'Dữ liệu số';
    case 'date':
      return 'Ngày tháng';
    case 'textarea':
      return 'Văn bản dài';
    case 'text':
    default:
      return 'Văn bản ngắn';
  }
}

export function getScoringMethodLabel(method: string): string {
  if (method === 'TIERS') {
    return 'Mức điểm cố định';
  }
  if (method === 'MATRIX') {
    return 'Bảng tra 2 điều kiện';
  }
  if (method === 'LINEAR') {
    return 'Mức điểm tăng/giảm';
  }
  return method;
}

export function getScoringMethodShortLabel(method: string): string {
  if (method === 'TIERS') {
    return 'Cố định';
  }
  if (method === 'MATRIX') {
    return 'Bảng tra';
  }
  return 'Tăng/giảm';
}
