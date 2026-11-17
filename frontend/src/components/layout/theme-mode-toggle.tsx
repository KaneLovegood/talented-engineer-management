'use client';

import { QueryClientContext } from '@tanstack/react-query';
import { Moon, Sun } from 'lucide-react';
import { useCallback, useContext, useRef, useSyncExternalStore } from 'react';

import {
  publishUserAppearance,
  readCachedUserAppearance,
  updateMyAppearance,
  USER_APPEARANCE_EVENT,
} from '@/features/system-config/api/user-appearance.api';
import {
  applyChromePreset,
  buildThemeFromSeed,
  detectActivePresetId,
  type PaletteMode,
} from '@/features/system-config/lib/appearance-palette';
import {
  applyAppearanceTheme,
  DEFAULT_APPEARANCE_THEME,
  normalizeAppearanceTheme,
} from '@/features/system-config/lib/appearance-theme';
import type { AppearanceTheme } from '@/features/system-config/types/appearance-theme.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';
import { cn } from '@/lib/utils';
import { useAuthSessionStore } from '@/stores/auth.store';

function subscribeThemeMode(callback: () => void) {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'attributes' && m.attributeName === 'class') {
        callback();
        break;
      }
    }
  });

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });

  window.addEventListener('storage', callback);
  window.addEventListener(USER_APPEARANCE_EVENT, callback);

  return () => {
    observer.disconnect();
    window.removeEventListener('storage', callback);
    window.removeEventListener(USER_APPEARANCE_EVENT, callback);
  };
}

function getThemeSnapshot(): PaletteMode {
  if (typeof window === 'undefined') {
    return 'light';
  }
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function getServerThemeSnapshot(): PaletteMode {
  return 'light';
}

function getCurrentTheme(
  userId?: string,
  cachedAppearance?: AppearanceTheme | null,
): AppearanceTheme {
  if (typeof window === 'undefined') {
    return DEFAULT_APPEARANCE_THEME;
  }
  if (userId) {
    const personal = readCachedUserAppearance(userId);
    if (personal) {
      return personal;
    }
  }
  if (cachedAppearance) {
    return normalizeAppearanceTheme(cachedAppearance);
  }
  return DEFAULT_APPEARANCE_THEME;
}

interface ThemeModeToggleProps {
  className?: string;
}

export function ThemeModeToggle({ className }: ThemeModeToggleProps) {
  const queryClient = useContext(QueryClientContext);
  const toggleSequenceRef = useRef(0);
  const currentMode = useSyncExternalStore(
    subscribeThemeMode,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );
  const userId = useAuthSessionStore((state) => state.user?.id);
  const isDark = currentMode === 'dark';

  const handleToggle = useCallback(() => {
    const targetMode: PaletteMode = currentMode === 'dark' ? 'light' : 'dark';
    const cachedQuery =
      userId && queryClient
        ? queryClient.getQueryData<{ appearance: AppearanceTheme | null }>([
            'user-appearance',
            userId,
          ])
        : undefined;

    const baseTheme = getCurrentTheme(userId, cachedQuery?.appearance);
    const activePresetId = detectActivePresetId(baseTheme, currentMode);
    const isCustom = activePresetId === null;

    const nextTheme = isCustom
      ? buildThemeFromSeed(baseTheme.primary, targetMode, baseTheme)
      : applyChromePreset(activePresetId ?? 'chrome-blue', targetMode, baseTheme);

    // Áp dụng ngay lập tức vào DOM
    applyAppearanceTheme(nextTheme);

    // Lưu trữ cấu hình cho tài khoản
    if (userId) {
      const requestSeq = ++toggleSequenceRef.current;
      if (queryClient) {
        void queryClient.cancelQueries({ queryKey: ['user-appearance', userId] });
        queryClient.setQueryData(['user-appearance', userId], { appearance: nextTheme });
      }
      publishUserAppearance(userId, nextTheme);
      void updateMyAppearance(nextTheme)
        .then((saved) => {
          const session = useAuthSessionStore.getState();
          if (
            requestSeq !== toggleSequenceRef.current ||
            session.status !== 'authenticated' ||
            session.user?.id !== userId
          ) {
            return;
          }
          const normalized = saved.appearance ? normalizeAppearanceTheme(saved.appearance) : null;
          if (queryClient) {
            queryClient.setQueryData(['user-appearance', userId], { appearance: normalized });
          }
          if (normalized) {
            publishUserAppearance(userId, normalized);
          }
        })
        .catch((error) => {
          if (requestSeq === toggleSequenceRef.current) {
            toast.error(getApiErrorMessage(error));
          }
        });
    } else {
      try {
        const cached = localStorage.getItem('kstn_system_config_v1');
        const prev = cached ? JSON.parse(cached) : {};
        localStorage.setItem(
          'kstn_system_config_v1',
          JSON.stringify({ ...prev, appearance: nextTheme }),
        );
      } catch {
        // Bỏ qua lỗi ghi localStorage
      }
    }
  }, [currentMode, queryClient, userId]);

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={
        isDark
          ? 'Giao diện tối, nhấp để chuyển sang giao diện sáng'
          : 'Giao diện sáng, nhấp để chuyển sang giao diện tối'
      }
      title={
        isDark
          ? 'Giao diện tối • Nhấp để chuyển sang sáng'
          : 'Giao diện sáng • Nhấp để chuyển sang tối'
      }
      className={cn(
        'hover:bg-surface-3 focus-visible:ring-surface-tint/40 grid size-9 place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2',
        isDark ? 'text-indigo-400 hover:text-indigo-300' : 'text-amber-500 hover:text-amber-600',
        className,
      )}
    >
      {isDark ? (
        <Moon
          aria-hidden="true"
          className="size-[18px] transition-transform duration-200 hover:-rotate-12"
        />
      ) : (
        <Sun
          aria-hidden="true"
          className="size-[18px] transition-transform duration-200 hover:rotate-45"
        />
      )}
    </button>
  );
}
