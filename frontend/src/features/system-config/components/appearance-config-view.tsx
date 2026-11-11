'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Palette } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { FormSkeleton } from '@/components/ui/skeleton';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';

import { getAdminSystemConfig, updateSystemConfig } from '../api/system-config.api';
import { applyAppearanceTheme } from '../lib/appearance-theme';
import type { AppearanceTheme } from '../types/appearance-theme.types';
import { AppearanceTab } from './tabs/appearance-tab';

export function AppearanceConfigView() {
  const { data: config, isLoading } = useQuery({
    queryKey: ['system-config', 'admin'],
    queryFn: getAdminSystemConfig,
  });

  if (isLoading || !config) {
    return (
      <main className="bg-bg text-fg min-h-dvh pb-16 transition-[padding-left] duration-200 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
          <PageHeader
            icon={Palette}
            titleClassName="text-lg sm:text-xl"
            title="Tùy chỉnh giao diện"
            subtitle="Điều chỉnh màu sắc, font chữ và cỡ chữ hiển thị trên toàn hệ thống"
          />
          <div className="mt-6">
            <FormSkeleton label="Đang tải cấu hình giao diện..." />
          </div>
        </div>
      </main>
    );
  }

  return <AppearanceConfigForm initialTheme={config.appearance} />;
}

function AppearanceConfigForm({ initialTheme }: { initialTheme: AppearanceTheme }) {
  const queryClient = useQueryClient();
  const [theme, setTheme] = useState(initialTheme);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const latestTheme = useRef(theme);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const saveMutation = useMutation({
    mutationFn: (appearance: AppearanceTheme) => updateSystemConfig({ appearance }),
    onSuccess: (updated, saved) => {
      queryClient.setQueryData(['system-config', 'admin'], updated);
      void queryClient.invalidateQueries({ queryKey: ['system-config'], exact: true });
      if (JSON.stringify(saved) === JSON.stringify(latestTheme.current)) {
        setStatus('saved');
      }
    },
    onError: (error) => {
      setStatus('idle');
      toast.error(getApiErrorMessage(error));
    },
  });

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleChange = (next: AppearanceTheme) => {
    latestTheme.current = next;
    setTheme(next);
    applyAppearanceTheme(next);
    setStatus('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => saveMutation.mutate(next), 500);
  };

  return (
    <main className="bg-bg text-fg min-h-dvh pb-16 transition-[padding-left] duration-200 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <PageHeader
            icon={Palette}
            titleClassName="text-lg sm:text-xl"
            title="Tùy chỉnh giao diện"
            subtitle="Điều chỉnh màu sắc, font chữ và cỡ chữ hiển thị trên toàn hệ thống. Thay đổi được áp dụng ngay."
          />
          <p role="status" aria-live="polite" className="text-fg-muted -mt-3 min-h-5 text-xs">
            {status === 'saving'
              ? 'Đang lưu…'
              : status === 'saved'
                ? 'Đã lưu và áp dụng cho toàn hệ thống'
                : ''}
          </p>
          <AppearanceTab theme={theme} onChange={handleChange} />
        </div>
      </div>
    </main>
  );
}
