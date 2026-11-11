'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Palette, RotateCcw, Save } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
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
  const [baseline, setBaseline] = useState(initialTheme);
  const isDirty = JSON.stringify(theme) !== JSON.stringify(baseline);

  useEffect(() => {
    if (!isDirty) {
      setBaseline(initialTheme);
      setTheme(initialTheme);
    }
  }, [initialTheme, isDirty]);

  const saveMutation = useMutation({
    mutationFn: (appearance: AppearanceTheme) => updateSystemConfig({ appearance }),
    onSuccess: (updated) => {
      applyAppearanceTheme(updated.appearance);
      setTheme(updated.appearance);
      setBaseline(updated.appearance);
      queryClient.setQueryData(['system-config', 'admin'], updated);
      void queryClient.invalidateQueries({ queryKey: ['system-config'], exact: true });
      toast.success('Đã lưu giao diện hệ thống');
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  return (
    <main
      className={`bg-bg text-fg min-h-dvh transition-[padding,padding-left] duration-200 lg:pl-(--sidebar-width) ${isDirty ? 'pb-28' : 'pb-16'}`}
    >
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <PageHeader
            icon={Palette}
            titleClassName="text-lg sm:text-xl"
            title="Tùy chỉnh giao diện"
            subtitle="Điều chỉnh màu sắc, font chữ và cỡ chữ hiển thị trên toàn hệ thống"
          />
          <AppearanceTab theme={theme} onChange={setTheme} />
        </div>
      </div>

      {isDirty && (
        <div className="pointer-events-none fixed inset-x-4 bottom-6 z-40 flex justify-center lg:right-0 lg:left-(--sidebar-width)">
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto flex w-full max-w-xl items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-2xl ring-1 ring-slate-900/5 backdrop-blur-md sm:px-5"
          >
            <p className="text-sm font-semibold text-slate-900">Có thay đổi chưa lưu</p>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTheme(baseline)}
                disabled={saveMutation.isPending}
                className="gap-1.5"
              >
                <RotateCcw className="size-3.5" />
                Hoàn tác
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => saveMutation.mutate(theme)}
                disabled={saveMutation.isPending}
                className="bg-accent hover:bg-accent-strong gap-1.5 text-white"
              >
                <Save className="size-3.5" />
                {saveMutation.isPending ? 'Đang lưu...' : 'LÁp dụng thay đổi'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
