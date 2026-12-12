'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileCode2, RotateCcw, Save, Search, Share2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';

import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { type DrivePillTab, DrivePillTabs } from '@/components/ui/drive-toolbar';
import { FormSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { syncWorkspaceQueryParam } from '@/features/workspace-tabs/lib/sync-route-query';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';

import { getAdminSystemConfig, updateSystemConfig } from '../api/system-config.api';
import { DEFAULT_SYSTEM_CONFIG, type SystemConfig } from '../types/system-config.types';
import { SeoMetaCard } from './seo-meta-card';
import { SeoPreviewCard } from './seo-preview-card';
import { SeoSitemapCard } from './seo-sitemap-card';
import { SeoSocialCard } from './seo-social-card';

type SeoSectionTab = 'all' | 'meta' | 'social' | 'sitemap';

const SEO_CONFIG_KEYS = [
  'metaTitle',
  'metaDescription',
  'metaKeywords',
  'canonicalUrl',
  'robotsIndexing',
  'ogTitle',
  'ogDescription',
  'ogImageUrl',
  'ogImageStorageKey',
  'admissionZaloGroupUrl',
  'admissionFanpageUrl',
  'admissionHandbookUrl',
  'sitemapEnabled',
  'sitemapChangeFreq',
  'sitemapPriority',
  'sitemapCustomUrls',
  'googleAnalyticsId',
] as const satisfies ReadonlyArray<keyof SystemConfig>;

function pickSeoPayload(source: SystemConfig): Partial<SystemConfig> {
  const picked: Record<string, unknown> = {};
  for (const key of SEO_CONFIG_KEYS) {
    if (source[key] !== undefined) {
      picked[key] = source[key];
    }
  }
  return picked as Partial<SystemConfig>;
}

const SEO_TABS: ReadonlyArray<DrivePillTab<SeoSectionTab>> = [
  { key: 'all', label: 'Tất cả' },
  { icon: Search, key: 'meta', label: 'Thẻ Meta' },
  { icon: Share2, key: 'social', label: 'Mạng xã hội' },
  { icon: FileCode2, key: 'sitemap', label: 'Sitemap & Robots' },
];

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
  const { data: config, isLoading } = useQuery({
    queryKey: ['system-config', 'admin'],
    queryFn: getAdminSystemConfig,
  });

  if (isLoading || !config) {
    return (
      <main className="bg-bg text-fg min-h-dvh pt-18 pb-16 transition-[padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1440px] space-y-4 px-4 sm:px-6 lg:px-8">
          <h1 className="sr-only">Quản lý SEO</h1>
          <FormSkeleton label="Đang tải cấu hình SEO..." />
        </div>
      </main>
    );
  }

  return <SeoConfigForm initialConfig={config} />;
}

function SeoConfigForm({ initialConfig }: { initialConfig: SystemConfig }) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const { canUpdate } = useRbac();
  const canUpdateSeo = canUpdate('SEO_CONFIG') || canUpdate('SYSTEM_CONFIG');
  const rawSection = searchParams.get('section') as SeoSectionTab | null;
  const [activeSection, setActiveSection] = useState<SeoSectionTab>(
    rawSection && ['all', 'meta', 'social', 'sitemap'].includes(rawSection) ? rawSection : 'all',
  );

  useEffect(() => {
    syncWorkspaceQueryParam('section', activeSection, 'all');
  }, [activeSection]);

  const baseline = useMemo(() => withSeoDefaults(initialConfig), [initialConfig]);
  const [formState, setFormState] = useState<SystemConfig>(() => withSeoDefaults(initialConfig));
  const isDirty =
    JSON.stringify(pickSeoPayload(formState)) !== JSON.stringify(pickSeoPayload(baseline));

  const { clearDraft } = useWorkspaceFormDraft<SystemConfig>({
    formKey: 'seo-config-edit',
    enabled: canUpdateSeo,
    isDirty,
    value: formState,
    onRestore: (draft) => {
      setFormState(withSeoDefaults(draft));
    },
  });

  useEffect(() => {
    if (!isDirty && initialConfig) {
      setFormState(withSeoDefaults(initialConfig));
    }
  }, [initialConfig, isDirty]);

  const updateMutation = useMutation({
    mutationFn: (data: Partial<SystemConfig>) => updateSystemConfig(data),
    onSuccess: (updated) => {
      clearDraft();
      const normalized = withSeoDefaults(updated);
      setFormState(normalized);
      queryClient.setQueryData(['system-config', 'admin'], normalized);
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
    if (!canUpdateSeo) {
      return;
    }
    updateMutation.mutate(pickSeoPayload(formState));
  };

  const handleReset = () => {
    setFormState(baseline);
    toast.info('Đã hoàn tác các thay đổi chưa lưu');
  };

  return (
    <main
      className={`bg-bg text-fg min-h-dvh pt-18 transition-[padding,padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width) ${isDirty ? 'pb-28' : 'pb-16'}`}
    >
      <div className="mx-auto w-full max-w-[1440px] space-y-4 px-4 sm:px-6 lg:px-8">
        <h1 className="sr-only">Quản lý SEO</h1>
        <BreadcrumbBack
          href="/dashboard/system-config"
          parentLabel="Thông tin hệ thống"
          currentLabel="Quản lý SEO"
          backLabel="Quay lại thông tin hệ thống"
        />
        <form id="seo-config-form" onSubmit={handleSave} className="space-y-5">
          {/* Pill Tabs & Save Actions cùng hàng chuẩn Google Drive */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <DrivePillTabs
              ariaLabel="Nhóm cấu hình SEO"
              items={SEO_TABS}
              value={activeSection}
              onChange={setActiveSection}
            />

            {canUpdateSeo && (
              <div className="flex items-center gap-2">
                {isDirty && (
                  <Button
                    type="button"
                    variant="drive-outline"
                    shape="pill"
                    size="pill-sm"
                    onClick={handleReset}
                    disabled={updateMutation.isPending}
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Hoàn tác</span>
                  </Button>
                )}
                <Button
                  type="submit"
                  form="seo-config-form"
                  variant="drive-primary"
                  shape="pill"
                  size="pill-sm"
                  disabled={!isDirty || updateMutation.isPending}
                  className="shadow-2xs"
                >
                  <Save className="size-3.5" />
                  <span>{updateMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Form Controls (7 cols) */}
            <div className="space-y-6 lg:col-span-7">
              <div className={activeSection === 'all' || activeSection === 'meta' ? '' : 'hidden'}>
                <SeoMetaCard formState={formState} onChange={handleChange} />
              </div>
              <div
                className={activeSection === 'all' || activeSection === 'social' ? '' : 'hidden'}
              >
                <SeoSocialCard formState={formState} onChange={handleChange} />
              </div>
              <div
                className={activeSection === 'all' || activeSection === 'sitemap' ? '' : 'hidden'}
              >
                <SeoSitemapCard formState={formState} onChange={handleChange} />
              </div>
            </div>

            {/* Right Column: Live Previews (5 cols) */}
            <div className="space-y-6 lg:col-span-5">
              <SeoPreviewCard formState={formState} />
            </div>
          </div>
        </form>
      </div>

      {/* Floating Save Bar contained cleanly within content area */}
      {canUpdateSeo && isDirty && (
        <div className="pointer-events-none fixed inset-x-4 bottom-6 z-40 flex justify-center lg:right-0 lg:left-(--sidebar-width)">
          <div
            role="status"
            aria-live="polite"
            className="animate-in fade-in slide-in-from-bottom-4 pointer-events-auto flex w-full max-w-2xl items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-2xl ring-1 ring-slate-900/5 backdrop-blur-md duration-200 sm:px-5"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">Có thay đổi SEO chưa lưu</p>
              <p className="hidden text-xs text-slate-500 sm:block">
                Lưu để cập nhật thông tin tìm kiếm và chia sẻ.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                onClick={handleReset}
                disabled={updateMutation.isPending}
              >
                <RotateCcw className="size-3.5" />
                <span>Hoàn tác</span>
              </Button>
              <Button
                type="submit"
                form="seo-config-form"
                variant="drive-primary"
                shape="pill"
                size="pill-sm"
                disabled={updateMutation.isPending}
                className="shadow-xs"
              >
                <Save className="size-3.5" />
                <span>{updateMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
