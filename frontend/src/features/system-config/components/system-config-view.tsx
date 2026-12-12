'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Building2, HardDrive, RotateCcw, Save, Server } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { type DrivePillTab, DrivePillTabs } from '@/components/ui/drive-toolbar';
import { FormSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { syncWorkspaceQueryParam } from '@/features/workspace-tabs/lib/sync-route-query';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';

import { getAdminSystemConfig, updateSystemConfig } from '../api/system-config.api';
import { type SystemConfig } from '../types/system-config.types';
import { GuideTab } from './tabs/guide-tab';
import { IdentityTab } from './tabs/identity-tab';
import { OperationsTab } from './tabs/operations-tab';
import { SmtpTab } from './tabs/smtp-tab';

type TabKey = 'identity' | 'operations' | 'smtp' | 'guide';

const TABS: ReadonlyArray<DrivePillTab<TabKey>> = [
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
      <main className="bg-bg text-fg min-h-dvh pt-18 pb-16 transition-[padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1440px] space-y-4 px-4 sm:px-6 lg:px-8">
          <h1 className="sr-only">Thông tin hệ thống</h1>
          <FormSkeleton label="Đang tải cấu hình hệ thống..." />
        </div>
      </main>
    );
  }

  return <SystemConfigForm initialConfig={config} />;
}

function SystemConfigForm({ initialConfig }: { initialConfig: SystemConfig }) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const { canUpdate } = useRbac();
  const canUpdateConfig = canUpdate('SYSTEM_CONFIG');
  const initialTab = (searchParams.get('tab') as TabKey) || 'identity';

  const [activeTab, setActiveTab] = useState<TabKey>(
    ['identity', 'operations', 'smtp', 'guide'].includes(initialTab) ? initialTab : 'identity',
  );

  useEffect(() => {
    syncWorkspaceQueryParam('tab', activeTab, 'identity');
  }, [activeTab]);

  const [formState, setFormState] = useState<SystemConfig>(initialConfig);
  const [baseline, setBaseline] = useState<SystemConfig>(initialConfig);
  const [smtpPasswordDraft, setSmtpPasswordDraft] = useState('');

  const isDirty =
    JSON.stringify(formState) !== JSON.stringify(baseline) || smtpPasswordDraft.trim().length > 0;

  const { clearDraft } = useWorkspaceFormDraft<{
    formState: SystemConfig;
    smtpPasswordDraft: string;
  }>({
    formKey: 'system-config-edit',
    enabled: canUpdateConfig,
    isDirty,
    value: { formState, smtpPasswordDraft },
    onRestore: (draft) => {
      if (draft.formState) {
        setFormState(draft.formState);
      }
      if (draft.smtpPasswordDraft !== undefined) {
        setSmtpPasswordDraft(draft.smtpPasswordDraft);
      }
    },
  });

  useEffect(() => {
    if (!isDirty && initialConfig) {
      setBaseline(initialConfig);
      setFormState(initialConfig);
    }
  }, [initialConfig, isDirty]);

  const updateMutation = useMutation({
    mutationFn: ({ appearance: _appearance, ...data }: Partial<SystemConfig>) =>
      updateSystemConfig({
        ...data,
        ...(smtpPasswordDraft.trim() ? { smtpPassword: smtpPasswordDraft } : {}),
      }),
    onSuccess: (updated) => {
      clearDraft();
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
    if (!canUpdateConfig) {
      return;
    }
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
      className={`bg-bg text-fg min-h-dvh pt-18 transition-[padding,padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width) ${isDirty ? 'pb-28' : 'pb-16'}`}
    >
      <div className="mx-auto w-full max-w-[1440px] space-y-4 px-4 sm:px-6 lg:px-8">
        <h1 className="sr-only">Thông tin hệ thống</h1>
        <form id="system-config-form" onSubmit={handleSave} className="space-y-5">
          {/* Pill Tabs & Save Actions cùng hàng chuẩn Google Drive */}
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2.5">
            <DrivePillTabs
              ariaLabel="Danh mục cấu hình hệ thống"
              className="max-w-full min-w-0"
              items={TABS}
              value={activeTab}
              onChange={setActiveTab}
            />

            {canUpdateConfig && (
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
                  form="system-config-form"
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

          {/* Active Tab Panel Content */}
          <div role="tabpanel" className="min-w-0">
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
      {canUpdateConfig && isDirty && (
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
                form="system-config-form"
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
