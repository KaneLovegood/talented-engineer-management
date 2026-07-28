"use client";

import { useRouter } from "next/navigation";
import { type ReactNode,useState } from "react";

import type { AuthUser } from "../auth.types";
import { getApiErrorMessage, logout } from "../auth-api";
import { useAuthSession } from "./auth-session-provider";

interface DashboardSessionProps {
  children: (session: {
    user: AuthUser;
    isLoggingOut: boolean;
    logout: () => Promise<void>;
  }) => ReactNode;
}

export function DashboardSession({ children }: DashboardSessionProps) {
  const router = useRouter();
  const { user } = useAuthSession();
  const [error, setError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    if (isLoggingOut) {
      return;
    }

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

  return (
    <>
      {children({ user, isLoggingOut, logout: handleLogout })}
      {error ? (
        <p
          role="alert"
          className="fixed inset-x-4 bottom-4 z-50 rounded-lg bg-[#ffdad6] px-3 py-2 text-[13px] leading-[18px] text-[#93000a] shadow-[0_8px_30px_rgba(26,66,138,0.12)] sm:right-6 sm:left-auto sm:w-[360px]"
        >
          {error}
        </p>
      ) : null}
    </>
  );
}
