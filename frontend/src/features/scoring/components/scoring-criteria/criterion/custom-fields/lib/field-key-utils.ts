'use client';

import type { AttributeFieldType } from '@/features/achievements/types/achievement.types';

export const FIELD_TYPE_LABELS: Record<AttributeFieldType, string> = {
  text: 'Nội dung ngắn',
  textarea: 'Nội dung dài',
  number: 'Số',
  date: 'Ngày tháng',
  select: 'Chọn từ danh sách',
  file: 'Tải tệp lên',
};

export function slugifyKey(label: string): string {
  const normalized = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (!normalized || !/^[A-Z]/.test(normalized)) {
    return `FIELD_${normalized || Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  }
  return normalized;
}

export function generateUniqueKey(label: string, existingKeys: Set<string>): string {
  const base = slugifyKey(label);
  if (!existingKeys.has(base)) {
    return base;
  }
  let index = 2;
  while (existingKeys.has(`${base}_${index}`)) {
    index++;
  }
  return `${base}_${index}`;
}

let groupIdCounter = 0;

export function generateGroupId(prefix: string): string {
  groupIdCounter += 1;
  return `group_${prefix}_${Date.now()}_${groupIdCounter}`;
}
