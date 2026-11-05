'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Building2, HardDrive, Info, RotateCcw, Save, Server } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';
import { cn } from '@/lib/utils';

import { getAdminSystemConfig, updateSystemConfig } from '../api/system-config.api';
import { DEFAULT_SYSTEM_CONFIG, type SystemConfig } from '../types/system-config.types';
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
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get('tab') as TabKey) || 'identity';

  const [activeTab, setActiveTab] = useState<TabKey>(
    ['identity', 'operations', 'smtp', 'guide'].includes(initialTab) ? initialTab : 'identity',
  );

  const { data: config = DEFAULT_SYSTEM_CONFIG } = useQuery({
    queryKey: ['system-config', 'admin'],
    queryFn: getAdminSystemConfig,
  });

  const [formState, setFormState] = useState<SystemConfig>(config);
  const [smtpPasswordDraft, setSmtpPasswordDraft] = useState('');
  const isDirty =
    JSON.stringify(formState) !== JSON.stringify(config) || smtpPasswordDraft.trim().length > 0;

  useEffect(() => {
    if (config && !isDirty) {
      setFormState(config);
    }
  }, [config, isDirty]);

  const updateMutation = useMutation({
    mutationFn: (data: Partial<SystemConfig>) =>
      updateSystemConfig({
        ...data,
        ...(smtpPasswordDraft.trim() ? { smtpPassword: smtpPasswordDraft } : {}),
      }),
    onSuccess: (updated) => {
      setSmtpPasswordDraft('');
      setFormState(updated);
      queryClient.setQueryData(['system-config', 'admin'], updated);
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
  };

  const handleSave = (e?: React.FormEvent) => {
    e?.preventDefault();
    updateMutation.mutate(formState);
  };

  const handleReset = () => {
    setFormState(config);
    setSmtpPasswordDraft('');
    toast.info('Đã hoàn tác các thay đổi chưa lưu');
  };

  return (
    <main
      className={`bg-bg text-fg min-h-dvh transition-[padding,padding-left] duration-200 lg:pl-(--sidebar-width) ${isDirty ? 'pb-24' : 'pb-16'}`}
    >
      <div className="mx-auto max-w-[1200px] px-4 pt-20 sm:px-6 lg:px-8">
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
                    'flex shrink-0 items-center gap-2 rounded-t-xl border-b-2 px-4 py-3 text-xs font-semibold transition-all outline-none',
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
      {isDirty && (
        <footer
          role="status"
          aria-live="polite"
          className="border-line bg-surface fixed inset-x-0 bottom-0 z-40 border-t px-4 py-3 shadow-sm sm:px-6 lg:pr-8 lg:pl-[calc(var(--sidebar-width)+2rem)]"
        >
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-fg text-sm font-semibold">Có thay đổi chưa lưu</p>
              <p className="text-fg-muted hidden text-xs sm:block">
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
                className="h-9 gap-1.5 rounded-lg text-xs font-medium"
              >
                <RotateCcw className="size-3.5" />
                <span>Hoàn tác</span>
              </Button>
              <Button
                type="submit"
                form="system-config-form"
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
