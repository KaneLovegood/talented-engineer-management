'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Cloud, CloudCheck, CloudOff, LoaderCircle, RotateCcw } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { DriveSheetMain } from '@/components/ui/drive-surface';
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

function AppearanceHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="border-line/70 flex flex-wrap items-center justify-between gap-4 border-b pb-5">
      <div className="flex min-w-0 items-center gap-3">
        <BackButton fallbackUrl="/dashboard/system-config" className="bg-surface-2 size-10" />
        <div>
          <h1 className="text-fg text-xl font-semibold tracking-tight sm:text-2xl">
            Tùy chỉnh giao diện
          </h1>
          <p className="text-fg-muted mt-1 text-xs sm:text-sm">
            Chỉ áp dụng cho tài khoản của bạn.
          </p>
        </div>
      </div>
      {children}
    </header>
  );
}

export function AppearanceConfigView() {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const query = useQuery({
    queryKey: ['user-appearance', userId],
    queryFn: ({ signal }) => getMyAppearance(signal),
    enabled: !!userId,
  });

  return (
    <DriveSheetMain>
      <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 pt-3 pb-8 sm:px-6 sm:pt-4 lg:pt-1 xl:px-8">
        {(query.isError || !query.data || !userId) && <AppearanceHeader />}
        {query.isError ? (
          <div
            role="alert"
            className="bg-danger-soft text-danger space-y-3 rounded-2xl p-5 text-sm"
          >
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
    </DriveSheetMain>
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
  const [resetVersion, setResetVersion] = useState(0);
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
          if (saved === null) {
            setResetVersion((version) => version + 1);
          }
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
    if (mounted.current) {
      setStatus('saving');
    }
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
    const changes = appearancePatch(latestTheme.current, next, replaceColors);
    if (Object.keys(changes).length === 0) {
      return;
    }
    pendingPatch.current = { ...pendingPatch.current, ...changes };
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

  const resetAll = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    pendingPatch.current = {};
    resetPending.current = true;
    setStatus('saving');
    mutation.mutate(null);
  };

  const { icon: StatusIcon, label } = {
    idle: { icon: Cloud, label: 'Tự động lưu' },
    saving: { icon: LoaderCircle, label: 'Đang lưu…' },
    saved: { icon: CloudCheck, label: 'Đã lưu' },
    error: { icon: CloudOff, label: 'Chưa lưu được' },
  }[status];

  return (
    <>
      <AppearanceHeader>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 max-sm:w-full max-sm:justify-between sm:gap-x-4">
          <div className="flex flex-wrap items-center gap-2">
            <p
              role="status"
              className={cn(
                'flex items-center gap-1.5 text-xs font-medium',
                status === 'error' ? 'text-danger' : 'text-fg-muted',
              )}
            >
              <StatusIcon
                aria-hidden="true"
                className={cn(
                  'size-4',
                  status === 'saving' && 'motion-safe:animate-spin',
                  status === 'saved' && 'text-ok',
                )}
              />
              {label}
            </p>
            {status === 'error' && (
              <Button
                type="button"
                variant="drive-tonal"
                size="pill-sm"
                shape="pill"
                onClick={mutation.variables === null ? resetAll : flushSave}
                disabled={mutation.isPending}
              >
                Thử lại
              </Button>
            )}
          </div>
          <SimpleTooltip
            content="Khôi phục màu sắc, phông chữ và cỡ chữ mặc định"
            side="bottom"
            align="end"
          >
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              className="h-10"
              disabled={mutation.isPending}
              onClick={resetAll}
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              Đặt lại tất cả
            </Button>
          </SimpleTooltip>
        </div>
      </AppearanceHeader>
      <fieldset disabled={mutation.isPending && mutation.variables === null} className="min-w-0">
        <legend className="sr-only">Giao diện cá nhân</legend>
        <AppearanceTab key={resetVersion} theme={theme} onChange={handleChange} />
      </fieldset>
    </>
  );
}
