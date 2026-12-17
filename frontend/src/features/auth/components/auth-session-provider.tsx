'use client';

import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';

import { CardGridSkeleton, Skeleton } from '@/components/ui/skeleton';
import {
  getAuthSessionSnapshot,
  getCurrentUser,
  subscribeToAuthSession,
} from '@/features/auth/api/auth.api';
import type { AuthUser } from '@/features/auth/types/auth.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { useAuthSessionStore } from '@/stores/auth.store';

interface AuthSessionContextValue {
  user: AuthUser;
}

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const status = useAuthSessionStore((state) => state.status);
  const [initializationError, setInitializationError] = useState<string | null>(null);

  useEffect(() => subscribeToAuthSession(() => undefined), []);

  useEffect(() => {
    if (status === 'authenticated') {
      setInitializationError(null);
      return;
    }

    if (status === 'unauthenticated') {
      router.replace('/login?redirect=/dashboard');
      return;
    }

    let isActive = true;

    getCurrentUser().catch((error: unknown) => {
      if (!isActive) {
        return;
      }

      if (getAuthSessionSnapshot().status === 'unauthenticated') {
        router.replace('/login?redirect=/dashboard');
      } else {
        setInitializationError(getApiErrorMessage(error));
      }
    });

    return () => {
      isActive = false;
    };
  }, [router, status]);

  if (status !== 'authenticated') {
    if (initializationError) {
      return (
        <main className="bg-bg grid min-h-dvh place-items-center p-4">
          <div
            role="alert"
            className="border-danger-soft bg-danger-soft text-danger w-full max-w-lg rounded-xl border p-5 text-sm"
          >
            <p>{initializationError}</p>
            <button
              type="button"
              onClick={() => router.replace('/login')}
              className="mt-3 inline-flex items-center rounded-md border border-current/25 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              Về trang đăng nhập
            </button>
          </div>
        </main>
      );
    }

    return (
      <main role="status" aria-live="polite" className="bg-bg min-h-dvh pb-8">
        <span className="sr-only">Đang kiểm tra phiên đăng nhập</span>
        <div className="border-line-strong/50 h-16 border-b bg-white px-4 py-3 sm:px-6 lg:px-8">
          <Skeleton className="h-10 w-56" />
        </div>
        <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-6 lg:px-8">
          <Skeleton className="h-8 w-72 max-w-full" />
          <Skeleton className="mt-3 h-4 w-[36rem] max-w-full" />
          <CardGridSkeleton className="mt-6" label="Đang kiểm tra phiên đăng nhập" />
        </div>
      </main>
    );
  }

  return children;
}

export function useAuthSession(): AuthSessionContextValue {
  const user = useAuthSessionStore((state) => state.user);

  if (!user) {
    throw new Error('useAuthSession must be used inside AuthSessionProvider.');
  }

  return { user };
}
