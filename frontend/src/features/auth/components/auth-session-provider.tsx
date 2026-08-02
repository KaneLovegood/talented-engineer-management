"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";

import {
  getApiErrorMessage,
  getAuthSessionSnapshot,
  getCurrentUser,
  subscribeToAuthSession,
} from "@/features/auth/api/auth.api";
import type { AuthUser } from "@/features/auth/types/auth.types";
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
    return (
      <div
        role="status"
        className="flex min-h-dvh items-center justify-center gap-2 bg-[#f7f9fc] text-sm text-[#434651]"
      >
        <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
        {initializationError ?? "Đang kiểm tra phiên đăng nhập"}
      </div>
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
