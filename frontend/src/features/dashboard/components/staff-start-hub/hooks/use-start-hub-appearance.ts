'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  getMyAppearance,
  patchMyAppearance,
  previewUserAppearance,
  publishUserAppearance,
  readCachedUserAppearance,
  resetMyAppearance,
  USER_APPEARANCE_EVENT,
  type UserAppearanceUpdate,
} from '@/features/system-config/api/user-appearance.api';
import {
  applyChromePreset,
  buildThemeFromSeed,
  detectActivePresetId,
  detectPaletteMode,
  type PaletteMode,
} from '@/features/system-config/lib/appearance-palette';
import { appearancePatch, retainWantedPatch } from '@/features/system-config/lib/appearance-patch';
import {
  DEFAULT_APPEARANCE_THEME,
  normalizeAppearanceTheme,
} from '@/features/system-config/lib/appearance-theme';
import type { AppearanceTheme } from '@/features/system-config/types/appearance-theme.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';
import { useAuthSessionStore } from '@/stores/auth.store';

export type AppearanceSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export function useStartHubAppearance(userId: string | null, enabled: boolean) {
  const queryClient = useQueryClient();
  const [theme, setTheme] = useState<AppearanceTheme>(() => {
    if (userId && typeof window !== 'undefined') {
      return readCachedUserAppearance(userId) ?? DEFAULT_APPEARANCE_THEME;
    }
    return DEFAULT_APPEARANCE_THEME;
  });
  const [status, setStatus] = useState<AppearanceSaveStatus>('idle');

  const latestThemeRef = useRef<AppearanceTheme>(theme);
  const pendingPatchRef = useRef<Partial<AppearanceTheme>>({});
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mountedRef = useRef(true);
  const resetPendingRef = useRef(false);

  const isCurrentAccount = useCallback(() => {
    if (!userId) {
      return false;
    }
    const session = useAuthSessionStore.getState();
    return session.status === 'authenticated' && session.user?.id === userId;
  }, [userId]);

  const query = useQuery({
    queryKey: ['user-appearance', userId],
    queryFn: ({ signal }) => getMyAppearance(signal),
    enabled: Boolean(userId) && enabled,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!query.data || Object.keys(pendingPatchRef.current).length > 0) {
      return;
    }
    const resolved = query.data.appearance ?? DEFAULT_APPEARANCE_THEME;
    latestThemeRef.current = resolved;
    setTheme(resolved);
  }, [query.data]);

  useEffect(() => {
    if (!userId) {
      return;
    }
    const cached = readCachedUserAppearance(userId);
    const next = cached ?? DEFAULT_APPEARANCE_THEME;
    latestThemeRef.current = next;
    setTheme(next);
    setStatus('idle');
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      return;
    }
    const handlePersonalUpdate = (event: Event) => {
      const detail = (event as CustomEvent<UserAppearanceUpdate>).detail;
      if (detail?.userId !== userId) {
        return;
      }
      const resolved = detail.appearance
        ? normalizeAppearanceTheme(detail.appearance)
        : DEFAULT_APPEARANCE_THEME;
      if (JSON.stringify(resolved) !== JSON.stringify(latestThemeRef.current)) {
        latestThemeRef.current = resolved;
        setTheme(resolved);
      }
    };
    window.addEventListener(USER_APPEARANCE_EVENT, handlePersonalUpdate);
    return () => window.removeEventListener(USER_APPEARANCE_EVENT, handlePersonalUpdate);
  }, [userId]);

  const mutation = useMutation({
    scope: { id: `user-appearance:${userId ?? 'anon'}` },
    mutationFn: async (
      save: { snapshot: AppearanceTheme; patch: Partial<AppearanceTheme> } | null,
    ) => {
      if (!userId || !isCurrentAccount()) {
        throw new Error('Phiên đăng nhập đã thay đổi.');
      }
      const updated = save ? await patchMyAppearance(save.patch) : await resetMyAppearance();
      if (isCurrentAccount()) {
        queryClient.setQueryData(['user-appearance', userId], updated);
        if (
          save === null ||
          (Object.keys(pendingPatchRef.current).length === 0 &&
            JSON.stringify(save.snapshot) === JSON.stringify(latestThemeRef.current))
        ) {
          publishUserAppearance(userId, updated.appearance);
        }
      }
      return updated;
    },
    onSuccess: (updated, saved) => {
      if (!userId || !isCurrentAccount()) {
        return;
      }
      if (saved === null) {
        resetPendingRef.current = false;
      }
      if (Object.keys(pendingPatchRef.current).length > 0) {
        clearTimeout(timerRef.current);
        timerRef.current = undefined;
        const nextPatch = pendingPatchRef.current;
        pendingPatchRef.current = {};
        mutation.mutate({ snapshot: latestThemeRef.current, patch: nextPatch });
        return;
      }
      if (
        !mountedRef.current ||
        saved === null ||
        JSON.stringify(saved.snapshot) === JSON.stringify(latestThemeRef.current)
      ) {
        publishUserAppearance(userId, updated.appearance);
        if (mountedRef.current) {
          const next = updated.appearance ?? DEFAULT_APPEARANCE_THEME;
          latestThemeRef.current = next;
          setTheme(next);
          setStatus('saved');
        }
      }
    },
    onError: (error, failed) => {
      if (failed && !resetPendingRef.current) {
        pendingPatchRef.current = {
          ...retainWantedPatch(failed.patch, latestThemeRef.current),
          ...pendingPatchRef.current,
        };
      }
      if (failed === null) {
        resetPendingRef.current = false;
      }
      if (!mountedRef.current || !isCurrentAccount()) {
        return;
      }
      setStatus('error');
      toast.error(getApiErrorMessage(error));
    },
  });

  const flushSave = useCallback(() => {
    if (!userId || Object.keys(pendingPatchRef.current).length === 0) {
      return;
    }
    const patch = pendingPatchRef.current;
    pendingPatchRef.current = {};
    mutation.mutate({ snapshot: latestThemeRef.current, patch });
  }, [mutation, userId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const hasPendingSave =
        timerRef.current !== undefined || Object.keys(pendingPatchRef.current).length > 0;
      clearTimeout(timerRef.current);
      timerRef.current = undefined;
      if (userId && hasPendingSave && isCurrentAccount()) {
        publishUserAppearance(userId, latestThemeRef.current);
        queryClient.setQueryData(['user-appearance', userId], {
          appearance: latestThemeRef.current,
        });
        const patch = pendingPatchRef.current;
        pendingPatchRef.current = {};
        if (Object.keys(patch).length > 0) {
          void patchMyAppearance(patch).catch(() => {});
        }
      }
    };
  }, [isCurrentAccount, queryClient, userId]);

  const handleThemeChange = useCallback(
    (next: AppearanceTheme) => {
      if (!userId) {
        return;
      }
      pendingPatchRef.current = {
        ...pendingPatchRef.current,
        ...appearancePatch(latestThemeRef.current, next, true),
      };
      latestThemeRef.current = next;
      setTheme(next);
      previewUserAppearance(userId, next);
      setStatus('saving');
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = undefined;
        flushSave();
      }, 320);
    },
    [flushSave, userId],
  );

  const handleModeChange = useCallback(
    (targetMode: PaletteMode) => {
      const currentMode = detectPaletteMode(latestThemeRef.current);
      if (currentMode === targetMode) {
        return;
      }
      const activePresetId = detectActivePresetId(latestThemeRef.current, currentMode);
      const next =
        activePresetId === null
          ? buildThemeFromSeed(latestThemeRef.current.primary, targetMode, latestThemeRef.current)
          : applyChromePreset(activePresetId, targetMode, latestThemeRef.current);
      handleThemeChange(next);
    },
    [handleThemeChange],
  );

  const handleResetTheme = useCallback(() => {
    if (!userId) {
      return;
    }
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
    pendingPatchRef.current = {};
    resetPendingRef.current = true;
    setStatus('saving');
    mutation.mutate(null);
  }, [mutation, userId]);

  const currentMode = detectPaletteMode(theme);

  return {
    theme,
    currentMode,
    status,
    isResetting: mutation.isPending && mutation.variables === null,
    handleThemeChange,
    handleModeChange,
    handleResetTheme,
    retrySave: flushSave,
  };
}
