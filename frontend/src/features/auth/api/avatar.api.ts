import { useAuthSessionStore } from '@/stores/auth.store';

import { apiClient, setAuthenticated } from './http-client';

export async function uploadAvatar(
  file: File,
): Promise<{ avatarUrl: string; message: string; success: boolean }> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiClient.post<{
    avatarUrl: string;
    message: string;
    success: boolean;
  }>('/auth/avatar', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  const session = useAuthSessionStore.getState();
  if (session.user) {
    setAuthenticated({
      ...session.user,
      avatarUrl: response.data.avatarUrl,
    });
  }

  return response.data;
}
