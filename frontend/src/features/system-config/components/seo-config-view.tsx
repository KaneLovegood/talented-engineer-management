'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Globe, RotateCcw, Save } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';

import { getSystemConfig, updateSystemConfig } from '../api/system-config.api';
import { DEFAULT_SYSTEM_CONFIG, type SystemConfig } from '../types/system-config.types';
import { SeoMetaCard } from './seo-meta-card';
import { SeoPreviewCard } from './seo-preview-card';
import { SeoSitemapCard } from './seo-sitemap-card';
import { SeoSocialCard } from './seo-social-card';

export function SeoConfigView() {
  const queryClient = useQueryClient();

  const { data: config = DEFAULT_SYSTEM_CONFIG } = useQuery({
    queryKey: ['system-config'],
    queryFn: getSystemConfig,
  });

  const [formState, setFormState] = useState<SystemConfig>(config);
  const isDirty = JSON.stringify(formState) !== JSON.stringify(config);

  useEffect(() => {
    if (config && !isDirty) {
      setFormState(config);
    }
  }, [config, isDirty]);

  const updateMutation = useMutation({
    mutationFn: (data: Partial<SystemConfig>) => updateSystemConfig(data),
    onSuccess: (updated) => {
      setFormState(updated);
      queryClient.setQueryData(['system-config'], updated);
      void queryClient.invalidateQueries({ queryKey: ['system-config'] });
      toast.success('Đã lưu cấu hình SEO, Social Metadata & Sitemap thành công');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const handleChange = (field: keyof SystemConfig, value: unknown) => {
    setFormState((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSave = (e?: React.FormEvent) => {
    e?.preventDefault();
    updateMutation.mutate(formState);
  };

  const handleReset = () => {
    setFormState(config);
    toast.info('Đã hoàn tác các thay đổi chưa lưu');
  };

  return (
    <main className="bg-bg text-fg min-h-dvh pb-32 transition-[padding-left] duration-200 lg:pb-16 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1200px] px-4 pt-20 sm:px-6 lg:px-8">
        <form onSubmit={handleSave} className="space-y-6">
          <PageHeader
            icon={Globe}
            title="Quản lý SEO & Social Metadata"
            subtitle="Tối ưu hóa công cụ tìm kiếm (Google, Bing), phân phối XML Sitemap và tùy biến giao diện chia sẻ mạng xã hội"
            actions={
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleReset}
                  disabled={!isDirty || updateMutation.isPending}
                  className="h-8.5 gap-1.5 rounded-xl border-slate-300 text-xs font-medium"
                >
                  <RotateCcw className="size-3.5" />
                  <span>Hoàn tác</span>
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={updateMutation.isPending}
                  className="bg-accent hover:bg-accent-strong h-8.5 gap-1.5 rounded-xl px-4 text-xs font-semibold text-white shadow-xs"
                >
                  <Save className="size-3.5" />
                  <span>{updateMutation.isPending ? 'Đang lưu...' : 'Lưu SEO'}</span>
                </Button>
              </div>
            }
          />

          {/* Unsaved Changes Floating Alert */}
          {isDirty && (
            <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-900 shadow-2xs">
              <span className="font-medium">
                ⚠️ Bạn có những thay đổi cấu hình SEO chưa được lưu vào cơ sở dữ liệu.
              </span>
              <button
                type="button"
                onClick={() => handleSave()}
                className="font-bold underline hover:text-amber-950"
              >
                Lưu ngay
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Form Controls (7 cols) */}
            <div className="space-y-6 lg:col-span-7">
              <SeoMetaCard formState={formState} onChange={handleChange} />
              <SeoSocialCard formState={formState} onChange={handleChange} />
              <SeoSitemapCard formState={formState} onChange={handleChange} />
            </div>

            {/* Right Column: Live Previews (5 cols) */}
            <div className="space-y-6 lg:col-span-5">
              <SeoPreviewCard formState={formState} />
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
