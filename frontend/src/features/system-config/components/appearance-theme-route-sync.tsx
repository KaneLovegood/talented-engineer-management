'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

import { resetAppearanceThemeToDefault } from '../lib/appearance-theme';
import type { AppearanceTheme } from '../types/appearance-theme.types';
import { AppearanceThemeSync } from './appearance-theme-sync';

export function isAuthAppearanceExcludedPath(pathname: string | null): boolean {
  if (!pathname) {
    return false;
  }
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return (
    normalized === '/' ||
    normalized === '/login' ||
    normalized === '/forgot-password' ||
    normalized.startsWith('/forgot-password/') ||
    normalized === '/register' ||
    normalized.startsWith('/register/')
  );
}

/** Skip applying custom appearance settings on login/auth pages and reset root overrides. */
export function AppearanceThemeRouteSync({ defaultTheme }: { defaultTheme: AppearanceTheme }) {
  const pathname = usePathname();
  const isExcluded = isAuthAppearanceExcludedPath(pathname);

  useEffect(() => {
    if (isExcluded) {
      resetAppearanceThemeToDefault();
    }
  }, [isExcluded]);

  if (isExcluded) {
    return null;
  }

  return <AppearanceThemeSync defaultTheme={defaultTheme} />;
}
