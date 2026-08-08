"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";

import { CardGridSkeleton, Skeleton } from "@/components/ui/skeleton";
import {
  getAuthSessionSnapshot,
  getCurrentUser,
  subscribeToAuthSession,
} from "@/features/auth/api/auth.api";
import type { AuthUser } from "@/features/auth/types/auth.types";
import { getApiErrorMessage } from "@/lib/api-error";
import { useAuthSessionStore } from "@/stores/auth.store";

interface AuthSessionContextValue {
  user: AuthUser;
}

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const status = useAuthSessionStore((state) => state.status);
  const [initializationError, setInitializationError] = useState<string | null>(
    null,
  );

  useEffect(() => subscribeToAuthSession(() => undefined), []);

  useEffect(() => {
    if (status === "authenticated") {
      setInitializationError(null);
      return;
    }

    if (status === "unauthenticated") {
      router.replace("/?redirect=/dashboard");
      return;
    }

    let isActive = true;

    getCurrentUser().catch((error: unknown) => {
      if (!isActive) {
        return;
      }

      if (getAuthSessionSnapshot().status === "unauthenticated") {
        router.replace("/?redirect=/dashboard");
      } else {
        setInitializationError(getApiErrorMessage(error));
      }
    });

    return () => {
      isActive = false;
    };
  }, [router, status]);

  if (status !== "authenticated") {
    if (initializationError) {
      return (
        <main className="grid min-h-dvh place-items-center bg-[#f7f9fc] p-4">
          <div role="alert" className="w-full max-w-lg rounded-xl border border-[#ffb4ab] bg-[#ffdad6] p-5 text-sm text-[#93000a]">
            {initializationError}
          </div>
        </main>
      );
    }

    return (
      <main
        role="status"
        aria-live="polite"
        className="min-h-dvh bg-[#f7f9fc] pb-8"
      >
        <span className="sr-only">Đang kiểm tra phiên đăng nhập</span>
        <div className="h-16 border-b border-[#c4c6d2]/50 bg-white px-4 py-3 sm:px-6 lg:px-8">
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
    throw new Error("useAuthSession must be used inside AuthSessionProvider.");
  }

  return { user };
}
