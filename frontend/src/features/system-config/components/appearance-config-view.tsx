'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { FormSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';
import { cn } from '@/lib/utils';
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
    <main className="bg-bg text-fg min-h-dvh pt-18 pb-16 transition-[padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] space-y-4 px-4 sm:px-6 lg:px-8">
        <h1 className="sr-only">Tùy chỉnh giao diện</h1>
        <BreadcrumbBack
          href="/dashboard/system-config"
          parentLabel="Thông tin hệ thống"
          currentLabel="Tùy chỉnh giao diện"
          backLabel="Quay lại thông tin hệ thống"
        />
        {query.isError ? (
          <div role="alert" className="space-y-3">
            <p>{getApiErrorMessage(query.error)}</p>
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <p
          role="status"
          aria-live="polite"
          className={cn(
            'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs shadow-2xs',
            status === 'error'
              ? 'bg-danger-soft text-danger font-semibold'
              : status === 'saved'
                ? 'bg-emerald-50 font-semibold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'
                : status === 'saving'
                  ? 'bg-amber-50 font-semibold text-amber-700 dark:bg-amber-950/30 dark:text-amber-300'
                  : 'bg-accent-soft text-accent font-semibold',
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'size-2 shrink-0 rounded-full',
              status === 'error'
                ? 'bg-rose-500'
                : status === 'saved'
                  ? 'bg-emerald-500'
                  : status === 'saving'
                    ? 'bg-amber-500'
                    : 'bg-accent',
            )}
          />
          <span>
            {status === 'saving'
              ? 'Đang lưu…'
              : status === 'saved'
                ? 'Đã lưu'
                : status === 'error'
                  ? 'Chưa lưu được thay đổi. Vui lòng thử lại.'
                  : 'Áp dụng riêng cho tài khoản của bạn'}
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {status === 'error' && (
            <Button
              type="button"
              variant="drive-primary"
              shape="pill"
              size="pill-sm"
              className="shadow-2xs"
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
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              disabled={mutation.isPending}
              onClick={() => {
                clearTimeout(timer.current);
                timer.current = undefined;
                pendingPatch.current = {};
                resetPending.current = true;
                setStatus('saving');
                mutation.mutate(null);
              }}
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              <span>Đặt lại tất cả</span>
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
