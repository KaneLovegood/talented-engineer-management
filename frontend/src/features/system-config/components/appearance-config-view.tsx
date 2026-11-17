'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Palette, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { FormSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';
import { useAuthSessionStore } from '@/stores/auth.store';

import {
  getMyAppearance,
  patchMyAppearance,
  previewUserAppearance,
  publishUserAppearance,
  resetMyAppearance,
  USER_APPEARANCE_EVENT,
  type UserAppearanceUpdate,
} from '../api/user-appearance.api';
import { appearancePatch, retainWantedPatch } from '../lib/appearance-patch';
import { DEFAULT_APPEARANCE_THEME } from '../lib/appearance-theme';
import type { AppearanceTheme } from '../types/appearance-theme.types';
import { AppearanceTab } from './tabs/appearance-tab';

export function AppearanceConfigView() {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const query = useQuery({
    queryKey: ['user-appearance', userId],
    queryFn: ({ signal }) => getMyAppearance(signal),
    enabled: !!userId,
  });

  return (
    <main className="bg-bg text-fg min-h-dvh pb-16 transition-[padding-left] duration-200 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <PageHeader
          icon={Palette}
          titleClassName="text-lg sm:text-xl"
          title="Tùy chỉnh giao diện"
          subtitle="Tùy chỉnh màu sắc, font chữ và cỡ chữ cho riêng tài khoản của bạn"
        />
        {query.isError ? (
          <div role="alert" className="space-y-3">
            <p>{getApiErrorMessage(query.error)}</p>
            <Button
              type="button"
              variant="outline"
              shape="pill"
              size="sm"
              className="rounded-full px-3.5"
              onClick={() => void query.refetch()}
            >
              Thử lại
            </Button>
          </div>
        ) : !query.data || !userId ? (
          <FormSkeleton label="Đang tải giao diện cá nhân..." />
        ) : (
          <AppearanceConfigForm
            key={userId}
            userId={userId}
            initialTheme={query.data.appearance ?? DEFAULT_APPEARANCE_THEME}
            defaultTheme={DEFAULT_APPEARANCE_THEME}
          />
        )}
      </div>
    </main>
  );
}

function AppearanceConfigForm({
  initialTheme,
  defaultTheme,
  userId,
}: {
  initialTheme: AppearanceTheme;
  defaultTheme: AppearanceTheme;
  userId: string;
}) {
  const queryClient = useQueryClient();
  const [theme, setTheme] = useState(initialTheme);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const latestTheme = useRef(theme);
  const pendingPatch = useRef<Partial<AppearanceTheme>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(true);
  const resetPending = useRef(false);
  const inFlightCount = useRef(0);
  const lastSaveFailed = useRef(false);
  const isCurrentAccount = () => {
    const session = useAuthSessionStore.getState();
    return session.status === 'authenticated' && session.user?.id === userId;
  };

  const mutation = useMutation({
    scope: { id: `user-appearance:${userId}` },
    mutationFn: async (
      save: { snapshot: AppearanceTheme; patch: Partial<AppearanceTheme> } | null,
    ) => {
      if (!isCurrentAccount()) {
        throw new Error('Phiên đăng nhập đã thay đổi.');
      }
      inFlightCount.current += 1;
      try {
        const updated = save ? await patchMyAppearance(save.patch) : await resetMyAppearance();
        // Sync cache and localStorage inside mutationFn so navigating away never drops a completed save.
        if (isCurrentAccount()) {
          queryClient.setQueryData(['user-appearance', userId], updated);
          if (
            save === null ||
            (Object.keys(pendingPatch.current).length === 0 &&
              JSON.stringify(save.snapshot) === JSON.stringify(latestTheme.current))
          ) {
            publishUserAppearance(userId, updated.appearance);
          }
        }
        return updated;
      } finally {
        inFlightCount.current = Math.max(0, inFlightCount.current - 1);
      }
    },
    onSuccess: (updated, saved) => {
      // Persist successful saves even if the user navigated away, but never apply them to another account.
      if (!isCurrentAccount()) {
        return;
      }
      lastSaveFailed.current = false;
      queryClient.setQueryData(['user-appearance', userId], updated);
      if (saved === null) {
        resetPending.current = false;
      }
      if (Object.keys(pendingPatch.current).length > 0) {
        clearTimeout(timer.current);
        timer.current = undefined;
        flushSave();
        return;
      }
      if (
        !mounted.current ||
        saved === null ||
        JSON.stringify(saved.snapshot) === JSON.stringify(latestTheme.current)
      ) {
        publishUserAppearance(userId, updated.appearance);
        if (mounted.current) {
          const next = updated.appearance ?? defaultTheme;
          latestTheme.current = next;
          setTheme(next);
          setStatus('saved');
        }
      }
    },
    onError: (error, failed) => {
      lastSaveFailed.current = true;
      if (failed && !resetPending.current) {
        pendingPatch.current = {
          ...retainWantedPatch(failed.patch, latestTheme.current),
          ...pendingPatch.current,
        };
      }
      if (failed === null) {
        resetPending.current = false;
      }
      if (!mounted.current || !isCurrentAccount()) {
        return;
      }
      setStatus('error');
      toast.error(getApiErrorMessage(error));
    },
  });

  const flushSave = () => {
    if (Object.keys(pendingPatch.current).length === 0) {
      return;
    }
    const patch = pendingPatch.current;
    pendingPatch.current = {};
    lastSaveFailed.current = false;
    mutation.mutate({ snapshot: latestTheme.current, patch });
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const hasPendingSave =
        timer.current !== undefined || Object.keys(pendingPatch.current).length > 0;
      clearTimeout(timer.current);
      timer.current = undefined;
      if (isCurrentAccount()) {
        if (hasPendingSave && !lastSaveFailed.current) {
          publishUserAppearance(userId, latestTheme.current);
          queryClient.setQueryData(['user-appearance', userId], {
            appearance: latestTheme.current,
          });
          flushSave();
        } else if (inFlightCount.current > 0 && !resetPending.current) {
          publishUserAppearance(userId, latestTheme.current);
          queryClient.setQueryData(['user-appearance', userId], {
            appearance: latestTheme.current,
          });
        } else if (lastSaveFailed.current) {
          const saved = queryClient.getQueryData<{ appearance: AppearanceTheme | null }>([
            'user-appearance',
            userId,
          ]);
          publishUserAppearance(userId, saved?.appearance ?? null);
        }
      }
    };
    // The form is keyed by account; the cleanup must use that account's initial scope.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient, userId]);

  useEffect(() => {
    const handlePersonalUpdate = (event: Event) => {
      const detail = (event as CustomEvent<UserAppearanceUpdate>).detail;
      if (detail?.userId === userId && detail?.appearance) {
        if (detail.appearance !== latestTheme.current) {
          clearTimeout(timer.current);
          timer.current = undefined;
          pendingPatch.current = {};
          lastSaveFailed.current = false;
          setStatus('idle');
        }
        latestTheme.current = detail.appearance;
        setTheme(detail.appearance);
      }
    };
    window.addEventListener(USER_APPEARANCE_EVENT, handlePersonalUpdate);
    return () => window.removeEventListener(USER_APPEARANCE_EVENT, handlePersonalUpdate);
  }, [userId]);

  const handleChange = (next: AppearanceTheme, replaceColors = false) => {
    pendingPatch.current = {
      ...pendingPatch.current,
      ...appearancePatch(latestTheme.current, next, replaceColors),
    };
    latestTheme.current = next;
    lastSaveFailed.current = false;
    setTheme(next);
    previewUserAppearance(userId, next);
    setStatus('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      flushSave();
    }, 500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" aria-live="polite" className="text-fg-muted min-h-5 text-xs">
          {status === 'saving'
            ? 'Đang lưu…'
            : status === 'saved'
              ? 'Đã lưu'
              : status === 'error'
                ? 'Chưa lưu được thay đổi. Vui lòng thử lại.'
                : 'Thay đổi chỉ áp dụng cho tài khoản của bạn.'}
        </p>
        <div className="flex flex-wrap gap-2">
          {status === 'error' && (
            <Button
              type="button"
              variant="outline"
              shape="pill"
              size="sm"
              className="rounded-full px-3.5 text-xs font-medium"
              onClick={flushSave}
            >
              Lưu lại
            </Button>
          )}
          <SimpleTooltip
            content="Khôi phục toàn bộ màu sắc, font chữ và cỡ chữ về mặc định của hệ thống"
            side="bottom"
            align="end"
          >
            <Button
              type="button"
              variant="outline"
              shape="pill"
              size="sm"
              disabled={mutation.isPending}
              onClick={() => {
                clearTimeout(timer.current);
                timer.current = undefined;
                pendingPatch.current = {};
                resetPending.current = true;
                setStatus('saving');
                mutation.mutate(null);
              }}
              className="gap-1.5 rounded-full px-3.5 text-xs font-medium"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              Đặt lại tất cả
            </Button>
          </SimpleTooltip>
        </div>
      </div>
      <fieldset disabled={mutation.isPending && mutation.variables === null} className="min-w-0">
        <AppearanceTab theme={theme} onChange={handleChange} />
      </fieldset>
    </div>
  );
}
