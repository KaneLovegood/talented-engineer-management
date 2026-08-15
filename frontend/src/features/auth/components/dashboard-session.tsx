'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ReactNode } from 'react';

import { logout } from '@/features/auth/api/auth.api';
import type { AuthUser } from '@/features/auth/types/auth.types';
import { notifyApiError } from '@/lib/notification';

import { useAuthSession } from './auth-session-provider';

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
    onError: (error) =>
      notifyApiError(error, {
        fallback: 'Không thể đăng xuất. Vui lòng thử lại.',
        id: 'logout-error',
      }),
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
    </>
  );
}
