'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, BookOpen, FlaskConical, RotateCcw, Save, Sliders } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';

import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { type DrivePillTab, DrivePillTabs } from '@/components/ui/drive-toolbar';
import { FormSkeleton } from '@/components/ui/skeleton';
import { AssistantRobotIcon } from '@/features/ai-assistant/components/assistant-robot-icon';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { syncWorkspaceQueryParam } from '@/features/workspace-tabs/lib/sync-route-query';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';

import { getAdminSystemConfig, updateSystemConfig } from '../api/system-config.api';
import {
  type AssistantConfig,
  DEFAULT_SYSTEM_CONFIG,
  type SystemConfig,
} from '../types/system-config.types';
import { AssistantAnalyticsTab } from './tabs/assistant-analytics-tab';
import { AssistantGeneralTab } from './tabs/assistant-general-tab';
import { AssistantKnowledgeTab } from './tabs/assistant-knowledge-tab';
import { AssistantPlaygroundTab } from './tabs/assistant-playground-tab';

type AssistantTabKey = 'general' | 'knowledge' | 'playground' | 'analytics';

const ASSISTANT_TABS: ReadonlyArray<DrivePillTab<AssistantTabKey>> = [
  { icon: Sliders, key: 'general', label: 'Cấu hình chung & Chỉ đạo' },
  { icon: BookOpen, key: 'knowledge', label: 'Kho tài liệu tri thức động' },
  { icon: FlaskConical, key: 'playground', label: 'Kiểm thử RAG' },
  { icon: BarChart3, key: 'analytics', label: 'Thống kê & Vận hành' },
];

export function AssistantConfigView() {
  const { data: config, isLoading } = useQuery({
    queryKey: ['system-config', 'admin'],
    queryFn: getAdminSystemConfig,
  });

  if (isLoading || !config) {
    return (
      <main className="bg-bg text-fg min-h-dvh pt-18 pb-16 transition-[padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1440px] space-y-4 px-4 sm:px-6 lg:px-8">
          <h1 className="sr-only">Cấu hình Trợ lý ảo</h1>
          <FormSkeleton label="Đang tải dữ liệu cấu hình Trợ lý ảo..." />
        </div>
      </main>
    );
  }

  return <AssistantConfigForm initialConfig={config} />;
}

function AssistantConfigForm({ initialConfig }: { initialConfig: SystemConfig }) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const { canUpdate } = useRbac();
  const canUpdateConfig = canUpdate('SYSTEM_CONFIG');
  const rawTab = searchParams.get('tab') as AssistantTabKey | null;
  const [activeTab, setActiveTab] = useState<AssistantTabKey>(
    rawTab && ['general', 'knowledge', 'playground', 'analytics'].includes(rawTab)
      ? rawTab
      : 'general',
  );

  useEffect(() => {
    syncWorkspaceQueryParam('tab', activeTab, 'general');
  }, [activeTab]);

  const defaultAssistant = initialConfig.assistantConfig ?? DEFAULT_SYSTEM_CONFIG.assistantConfig!;

  const [assistantState, setAssistantState] = useState<AssistantConfig>(defaultAssistant);
  const [baseline, setBaseline] = useState<AssistantConfig>(defaultAssistant);

  const isDirty = JSON.stringify(assistantState) !== JSON.stringify(baseline);

  const { clearDraft } = useWorkspaceFormDraft<AssistantConfig>({
    formKey: 'assistant-config-edit',
    enabled: canUpdateConfig,
    isDirty,
    value: assistantState,
    onRestore: (draft) => {
      setAssistantState(draft);
    },
  });

  useEffect(() => {
    if (!isDirty && initialConfig.assistantConfig) {
      setBaseline(initialConfig.assistantConfig);
      setAssistantState(initialConfig.assistantConfig);
    }
  }, [initialConfig, isDirty]);

  const updateMutation = useMutation({
    mutationFn: (data: AssistantConfig) =>
      updateSystemConfig({
        assistantConfig: data,
      }),
    onSuccess: (updated) => {
      clearDraft();
      const nextConf = updated.assistantConfig ?? assistantState;
      setAssistantState(nextConf);
      setBaseline(nextConf);
      queryClient.setQueryData(['system-config', 'admin'], updated);
      queryClient.setQueryData(['system-config'], updated);
      void queryClient.invalidateQueries({ queryKey: ['system-config'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-assistant', 'admin', 'analytics'] });
      toast.success('Đã lưu cấu hình và tài liệu huấn luyện Trợ lý ảo thành công');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const handleReset = () => {
    setAssistantState(baseline);
  };

  const handleSave = () => {
    if (!canUpdateConfig) {
      return;
    }
    updateMutation.mutate(assistantState);
  };

  return (
    <main className="bg-bg text-fg min-h-dvh pt-18 pb-16 transition-[padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-8">
        <BreadcrumbBack
          href="/dashboard/system-config"
          parentLabel="Thông tin hệ thống"
          currentLabel="Cấu hình trợ lý ảo"
          backLabel="Quay lại thông tin hệ thống"
        />
        {/* Page Header */}
        <div className="border-line bg-surface flex flex-col gap-4 rounded-2xl border p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-accent-soft text-accent flex size-11 shrink-0 items-center justify-center rounded-2xl">
              <AssistantRobotIcon className="size-8" />
            </div>
            <div>
              <h1 className="text-fg text-base font-bold sm:text-lg">Cấu hình trợ lý ảo</h1>
              <p className="text-fg-muted text-xs">
                Thiết lập định danh, chỉ đạo hành vi và kho tri thức động để Trợ lý ảo đọc và trả
                lời chính xác theo thời gian.
              </p>
            </div>
          </div>
        </div>

        {/* Tab Controls */}
        <DrivePillTabs
          ariaLabel="Phân nhóm cấu hình Trợ lý ảo"
          items={ASSISTANT_TABS}
          onChange={setActiveTab}
          value={activeTab}
        />

        {/* Tab Content */}
        {activeTab === 'general' && (
          <AssistantGeneralTab
            config={assistantState}
            onChange={(patch) => setAssistantState((prev) => ({ ...prev, ...patch }))}
          />
        )}
        {activeTab === 'knowledge' && (
          <AssistantKnowledgeTab
            documents={assistantState.knowledgeDocuments}
            onChange={(docs) =>
              setAssistantState((prev) => ({ ...prev, knowledgeDocuments: docs }))
            }
          />
        )}
        {activeTab === 'playground' && <AssistantPlaygroundTab />}
        {activeTab === 'analytics' && (
          <AssistantAnalyticsTab
            config={assistantState}
            isDirty={isDirty}
            isSaving={updateMutation.isPending}
            onChange={(patch) => setAssistantState((prev) => ({ ...prev, ...patch }))}
            onReset={handleReset}
            onSave={handleSave}
          />
        )}
      </div>

      {/* Floating Save Bar */}
      {canUpdateConfig && isDirty && (
        <div className="pointer-events-none fixed inset-x-4 bottom-6 z-40 flex justify-center lg:right-0 lg:left-(--sidebar-width)">
          <div
            role="status"
            aria-live="polite"
            className="animate-in fade-in slide-in-from-bottom-4 pointer-events-auto flex w-full max-w-2xl items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-2xl ring-1 ring-slate-900/5 backdrop-blur-md duration-200 sm:px-5"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">
                Có thay đổi cấu hình trợ lý ảo chưa lưu
              </p>
              <p className="hidden text-xs text-slate-500 sm:block">
                Lưu để cập nhật thông tin và huấn luyện trợ lý ảo.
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
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill-sm"
                onClick={handleSave}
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
