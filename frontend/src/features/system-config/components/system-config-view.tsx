'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Building2, HardDrive, Info, RotateCcw, Save, Server } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { FormSkeleton } from '@/components/ui/skeleton';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';
import { cn } from '@/lib/utils';

import { getAdminSystemConfig, updateSystemConfig } from '../api/system-config.api';
import { applyAppearanceTheme } from '../lib/appearance-theme';
import { type SystemConfig } from '../types/system-config.types';
import { GuideTab } from './tabs/guide-tab';
import { IdentityTab } from './tabs/identity-tab';
import { OperationsTab } from './tabs/operations-tab';
import { SmtpTab } from './tabs/smtp-tab';

type TabKey = 'identity' | 'operations' | 'smtp' | 'guide';

const TABS: Array<{
  icon: React.ComponentType<{ className?: string }>;
  key: TabKey;
  label: string;
}> = [
  { icon: Building2, key: 'identity', label: 'Đơn vị & Nhận diện' },
  { icon: HardDrive, key: 'operations', label: 'Quy định & Vận hành' },
  { icon: Server, key: 'smtp', label: 'Máy chủ Email (SMTP)' },
  { icon: BookOpen, key: 'guide', label: 'Tài liệu hướng dẫn' },
];

export function SystemConfigView() {
  const { data: config, isLoading } = useQuery({
    queryKey: ['system-config', 'admin'],
    queryFn: getAdminSystemConfig,
  });

  if (isLoading || !config) {
    return (
      <main className="bg-bg text-fg min-h-dvh pb-16 transition-[padding-left] duration-200 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1440px] px-3 pt-16 sm:px-4 lg:px-6">
          <PageHeader
            icon={Info}
            title="Thông tin Hệ thống"
            subtitle="Quản lý thông tin đơn vị chủ quản, quy định nộp hồ sơ, máy chủ email thông báo và cẩm nang hướng dẫn sử dụng"
          />
          <div className="mt-6">
            <FormSkeleton label="Đang tải cấu hình hệ thống..." />
          </div>
        </div>
      </main>
    );
  }

  return <SystemConfigForm initialConfig={config} />;
}

function SystemConfigForm({ initialConfig }: { initialConfig: SystemConfig }) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get('tab') as TabKey) || 'identity';

  const [activeTab, setActiveTab] = useState<TabKey>(
    ['identity', 'operations', 'smtp', 'guide'].includes(initialTab) ? initialTab : 'identity',
  );

  const [formState, setFormState] = useState<SystemConfig>(initialConfig);
  const [baseline, setBaseline] = useState<SystemConfig>(initialConfig);
  const [smtpPasswordDraft, setSmtpPasswordDraft] = useState('');
  const persistedAppearanceRef = useRef(initialConfig.appearance);

  const isDirty =
    JSON.stringify(formState) !== JSON.stringify(baseline) || smtpPasswordDraft.trim().length > 0;

  useEffect(() => {
    if (!isDirty && initialConfig) {
      persistedAppearanceRef.current = initialConfig.appearance;
      setBaseline(initialConfig);
      setFormState(initialConfig);
    }
  }, [initialConfig, isDirty]);

  useEffect(() => {
    applyAppearanceTheme(formState.appearance);
  }, [formState.appearance]);

  useEffect(() => () => applyAppearanceTheme(persistedAppearanceRef.current), []);

  const updateMutation = useMutation({
    mutationFn: (data: Partial<SystemConfig>) =>
      updateSystemConfig({
        ...data,
        ...(smtpPasswordDraft.trim() ? { smtpPassword: smtpPasswordDraft } : {}),
      }),
    onSuccess: (updated) => {
      persistedAppearanceRef.current = updated.appearance;
      setSmtpPasswordDraft('');
      setFormState(updated);
      setBaseline(updated);
      queryClient.setQueryData(['system-config', 'admin'], updated);
      queryClient.setQueryData(['system-config'], updated);
      void queryClient.invalidateQueries({ queryKey: ['system-config'], exact: true });
      toast.success('Đã lưu cấu hình hệ thống thành công');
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
    if (
      field === 'maintenanceMode' ||
      field === 'announcementEnabled' ||
      field === 'announcementBanner'
    ) {
      queryClient.setQueryData<SystemConfig | undefined>(['system-config'], (current) => ({
        ...(current ?? baseline),
        [field]: value,
      }));
    }
  };

  const handleSave = (e?: React.FormEvent) => {
    e?.preventDefault();
    updateMutation.mutate(formState);
  };

  const handleReset = () => {
    setFormState(baseline);
    queryClient.setQueryData(['system-config'], baseline);
    setSmtpPasswordDraft('');
    toast.info('Đã hoàn tác các thay đổi chưa lưu');
  };

  return (
    <main
      className={`bg-bg text-fg min-h-dvh transition-[padding,padding-left] duration-200 lg:pl-(--sidebar-width) ${isDirty ? 'pb-28' : 'pb-16'}`}
    >
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <form id="system-config-form" onSubmit={handleSave} className="space-y-6">
          <PageHeader
            icon={Info}
            title="Thông tin Hệ thống"
            subtitle="Quản lý thông tin đơn vị chủ quản, quy định nộp hồ sơ, máy chủ email thông báo và cẩm nang hướng dẫn sử dụng"
          />

          {/* Modern Navigation Tabs Bar */}
          <div className="flex scrollbar-none gap-1.5 overflow-x-auto border-b border-slate-200 pb-px">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    'flex shrink-0 items-center gap-2 rounded-t-xl border-b-2 px-3 py-2 text-xs font-semibold transition-all outline-none',
                    isActive
                      ? 'border-blue-600 bg-white text-blue-600 shadow-2xs'
                      : 'border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-800',
                  )}
                >
                  <Icon className={cn('size-4', isActive ? 'text-blue-600' : 'text-slate-400')} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Tab Panel Content */}
          <div className="pt-2">
            {activeTab === 'identity' && (
              <IdentityTab formState={formState} onChange={handleChange} />
            )}
            {activeTab === 'operations' && (
              <OperationsTab formState={formState} onChange={handleChange} />
            )}
            {activeTab === 'smtp' && (
              <SmtpTab
                formState={formState}
                onChange={handleChange}
                passwordDraft={smtpPasswordDraft}
                onPasswordDraftChange={setSmtpPasswordDraft}
              />
            )}
            {activeTab === 'guide' && <GuideTab formState={formState} onChange={handleChange} />}
          </div>
        </form>
      </div>

      {/* Floating Save Bar contained cleanly within content area */}
      {isDirty && (
        <div className="pointer-events-none fixed inset-x-4 bottom-6 z-40 flex justify-center lg:right-0 lg:left-(--sidebar-width)">
          <div
            role="status"
            aria-live="polite"
            className="animate-in fade-in slide-in-from-bottom-4 pointer-events-auto flex w-full max-w-2xl items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-2xl ring-1 ring-slate-900/5 backdrop-blur-md duration-200 sm:px-5"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">Có thay đổi chưa lưu</p>
              <p className="hidden text-xs text-slate-500 sm:block">
                Lưu để áp dụng cấu hình mới cho hệ thống.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReset}
                disabled={updateMutation.isPending}
                className="h-9 gap-1.5 rounded-xl border-slate-200 text-xs font-medium hover:bg-slate-50"
              >
                <RotateCcw className="size-3.5" />
                <span>Hoàn tác</span>
              </Button>
              <Button
                type="submit"
                form="system-config-form"
                size="sm"
                disabled={updateMutation.isPending}
                className="bg-accent hover:bg-accent-strong h-9 gap-1.5 rounded-xl px-4 text-xs font-semibold text-white shadow-xs"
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
