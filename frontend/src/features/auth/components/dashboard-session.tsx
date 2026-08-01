"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { type ReactNode } from "react";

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
  const queryClient = useQueryClient();
  const { user } = useAuthSession();
  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
      router.replace("/");
      router.refresh();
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
