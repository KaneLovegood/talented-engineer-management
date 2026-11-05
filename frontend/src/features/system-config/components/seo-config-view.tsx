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

function withSeoDefaults(config: SystemConfig): SystemConfig {
  return {
    ...DEFAULT_SYSTEM_CONFIG,
    ...config,
    metaTitle: config.metaTitle?.trim() ? config.metaTitle : DEFAULT_SYSTEM_CONFIG.metaTitle,
    metaDescription: config.metaDescription?.trim()
      ? config.metaDescription
      : DEFAULT_SYSTEM_CONFIG.metaDescription,
    metaKeywords: config.metaKeywords?.trim()
      ? config.metaKeywords
      : DEFAULT_SYSTEM_CONFIG.metaKeywords,
    canonicalUrl: config.canonicalUrl?.trim()
      ? config.canonicalUrl
      : DEFAULT_SYSTEM_CONFIG.canonicalUrl,
    ogTitle: config.ogTitle?.trim() ? config.ogTitle : DEFAULT_SYSTEM_CONFIG.ogTitle,
    ogDescription: config.ogDescription?.trim()
      ? config.ogDescription
      : DEFAULT_SYSTEM_CONFIG.ogDescription,
    ogImageUrl: config.ogImageUrl?.trim() ? config.ogImageUrl : DEFAULT_SYSTEM_CONFIG.ogImageUrl,
  };
}

export function SeoConfigView() {
  const queryClient = useQueryClient();

  const { data: config = DEFAULT_SYSTEM_CONFIG } = useQuery({
    queryKey: ['system-config'],
    queryFn: getSystemConfig,
  });

  const baseline = withSeoDefaults(config);
  const [formState, setFormState] = useState<SystemConfig>(() => withSeoDefaults(config));
  const isDirty = JSON.stringify(formState) !== JSON.stringify(baseline);

  useEffect(() => {
    if (config && !isDirty) {
      setFormState(config);
    }
  }, [config, isDirty]);

  const updateMutation = useMutation({
    mutationFn: (data: Partial<SystemConfig>) => updateSystemConfig(data),
    onSuccess: (updated) => {
      const normalized = withSeoDefaults(updated);
      setFormState(normalized);
      queryClient.setQueryData(['system-config'], normalized);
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
    setFormState(baseline);
    toast.info('Đã hoàn tác các thay đổi chưa lưu');
  };

  return (
    <main
      className={`bg-bg text-fg min-h-dvh transition-[padding,padding-left] duration-200 lg:pl-(--sidebar-width) ${isDirty ? 'pb-24' : 'pb-16'}`}
    >
      <div className="mx-auto max-w-[1200px] px-4 pt-20 sm:px-6 lg:px-8">
        <form id="seo-config-form" onSubmit={handleSave} className="space-y-6">
          <PageHeader
            icon={Globe}
            title="Quản lý SEO & Social Metadata"
            subtitle="Tối ưu hóa công cụ tìm kiếm (Google, Bing), phân phối XML Sitemap và tùy biến giao diện chia sẻ mạng xã hội"
          />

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
      {isDirty && (
        <footer
          role="status"
          aria-live="polite"
          className="border-line bg-surface fixed inset-x-0 bottom-0 z-40 border-t px-4 py-3 shadow-sm sm:px-6 lg:pr-8 lg:pl-[calc(var(--sidebar-width)+2rem)]"
        >
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-fg text-sm font-semibold">Có thay đổi SEO chưa lưu</p>
              <p className="text-fg-muted hidden text-xs sm:block">
                Lưu để cập nhật thông tin tìm kiếm và chia sẻ.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReset}
                disabled={updateMutation.isPending}
                className="h-9 gap-1.5 rounded-lg text-xs font-medium"
              >
                <RotateCcw className="size-3.5" />
                <span>Hoàn tác</span>
              </Button>
              <Button
                type="submit"
                form="seo-config-form"
                size="sm"
                disabled={updateMutation.isPending}
                className="bg-accent hover:bg-accent-strong h-9 gap-1.5 rounded-lg px-4 text-xs font-semibold text-white"
              >
                <Save className="size-3.5" />
                <span>{updateMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
              </Button>
            </div>
          </div>
        </footer>
      )}
    </main>
  );
}
