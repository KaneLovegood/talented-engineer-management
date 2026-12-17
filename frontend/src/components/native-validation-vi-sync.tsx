'use client';

import { useEffect } from 'react';

import { attachVietnameseNativeValidation } from '@/lib/native-validation-vi';

/**
 * Mounts global capture-phase HTML5 constraint validation localization so browser bubbles
 * always appear in Vietnamese regardless of browser UI language.
 */
export function NativeValidationViSync() {
  useEffect(() => attachVietnameseNativeValidation(document), []);
  return null;
}
