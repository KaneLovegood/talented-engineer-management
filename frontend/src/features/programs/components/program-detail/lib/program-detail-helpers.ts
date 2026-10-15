'use client';

import type { ProgramClass } from '@/features/programs/types/programs.types';

export function deriveClassCodePrefix(majorName?: string): string {
  if (!majorName) {
    return '';
  }
  const abbreviation = majorName
    .replace(/[Đđ]/g, (letter) => (letter === 'Đ' ? 'D' : 'd'))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
  return abbreviation ? `DH${abbreviation}` : '';
}

export function deriveNextClassCode(
  program: { majorName?: string; entryCohortCode: string },
  existingClasses: ProgramClass[],
): string {
  const usedLetters = new Set<string>();
  let prefix = '';
  let suffix = '';

  for (const cls of existingClasses) {
    const match = cls.code.match(/^(.*?[0-9]+)([A-Z])(.*)$/);
    if (match) {
      prefix = match[1];
      usedLetters.add(match[2].toUpperCase());
      suffix = match[3];
    }
  }

  if (!prefix) {
    const classCodePrefix = deriveClassCodePrefix(program.majorName);
    const cohortNum = program.entryCohortCode.replace(/^K/i, '');
    prefix = `${classCodePrefix}${cohortNum}`;
    suffix = 'KSTN';
  }

  for (let i = 0; i < 26; i++) {
    const letter = String.fromCharCode(65 + i);
    const candidate = `${prefix}${letter}${suffix}`.toUpperCase();
    if (
      !usedLetters.has(letter) &&
      !existingClasses.some((c) => c.code.toUpperCase() === candidate)
    ) {
      return candidate;
    }
  }

  return `${prefix}${existingClasses.length + 1}${suffix}`.toUpperCase();
}
