"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { getApiErrorMessage, getCurrentUser, logout } from "../auth-api";
import type { AuthUser } from "../auth.types";

interface DashboardSessionProps {
  children: (session: {
    user: AuthUser;
    isLoggingOut: boolean;
    logout: () => Promise<void>;
  }) => ReactNode;
}

export function DashboardSession({ children }: DashboardSessionProps) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let isActive = true;

    getCurrentUser()
      .then((currentUser) => {
        if (isActive) setUser(currentUser);
      })
      .catch((requestError: unknown) => {
        if (!isActive) return;
        setError(getApiErrorMessage(requestError));
        router.replace("/?redirect=/dashboard");
      });

    return () => {
      isActive = false;
    };
  }, [router]);

  async function handleLogout() {
    setIsLoggingOut(true);
    setError(null);

    try {
      await logout();
      router.replace("/");
      router.refresh();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
      setIsLoggingOut(false);
    }
  }

  if (!user) {
    return (
      <div
        role="status"
        className="flex min-h-dvh items-center justify-center gap-2 bg-[#f7f9fc] text-sm text-[#434651]"
      >
        <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
        {error ?? "Đang kiểm tra phiên đăng nhập"}
      </div>
    );
  }

  return (
    <>
      {children({ user, isLoggingOut, logout: handleLogout })}
      {error ? (
        <p
          role="alert"
          className="fixed inset-x-4 bottom-4 z-50 rounded-lg bg-[#ffdad6] px-3 py-2 text-[13px] leading-[18px] text-[#93000a] shadow-[0_8px_30px_rgba(26,66,138,0.12)] sm:left-auto sm:right-6 sm:w-[360px]"
        >
          {error}
        </p>
      ) : null}
    </>
  );
}
