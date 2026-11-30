'use client';

import { useEffect } from 'react';

import { getCurrentUser, subscribeToAuthSession } from '@/features/auth/api/auth.api';
import { CompanionPanel } from '@/features/companion-panel/components/companion-panel';
import { useAuthSessionStore } from '@/stores/auth.store';

export function PreviewCompanion() {
  const status = useAuthSessionStore((state) => state.status);

  useEffect(() => subscribeToAuthSession(() => undefined), []);
  useEffect(() => {
    if (status === 'unknown') {
      void getCurrentUser().catch(() => undefined);
    }
  }, [status]);

  return status === 'authenticated' ? <CompanionPanel fullViewOnly /> : null;
}
