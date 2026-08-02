"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type ReactNode } from "react";

import { getApiErrorMessage, logout } from "@/features/auth/api/auth.api";
import type { AuthUser } from "@/features/auth/types/auth.types";
import { useAuthSession } from "./auth-session-provider";

interface DashboardSessionProps {
  children: (session: {
    user: AuthUser;
    isLoggingOut: boolean;
    logout: () => Promise<void>;
  }) => ReactNode;
}

export function DashboardSession({ children }: DashboardSessionProps) {
  const queryClient = useQueryClient();
  const { user } = useAuthSession();
  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
    },
  });

  return (
    <>
      {children({
        user,
        isLoggingOut: logoutMutation.isPending,
        logout: async () => {
          await logoutMutation.mutateAsync();
        },
      })}
      {logoutMutation.error ? (
        <p
          role="alert"
          className="fixed inset-x-4 bottom-4 z-50 rounded-lg bg-[#ffdad6] px-3 py-2 text-[13px] leading-[18px] text-[#93000a] shadow-[0_8px_30px_rgba(26,66,138,0.12)] sm:right-6 sm:left-auto sm:w-[360px]"
        >
          {getApiErrorMessage(logoutMutation.error)}
        </p>
      ) : null}
    </>
  );
}
