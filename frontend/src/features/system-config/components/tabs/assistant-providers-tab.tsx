'use client';

import { useMutation } from '@tanstack/react-query';
import {
  Activity,
  GitBranch,
  Layers,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { runAiAdminHealthCheck } from '@/features/ai-assistant/ai-assistant.api';
import type { AiAgentHealthCheckResponse } from '@/features/ai-assistant/types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';

import {
  type AssistantConfig,
  type AssistantOrchestrationConfig,
  type AssistantProviderConfig,
  type AssistantProviderKind,
  DEFAULT_ASSISTANT_ORCHESTRATION,
} from '../../types/system-config.types';
import { AssistantHealthCheckPanel } from './assistant-health-check-panel';
import { AssistantProviderCard, PROVIDER_PRESETS } from './assistant-provider-card';

interface AssistantProvidersTabProps {
  config: AssistantConfig;
  isDirty: boolean;
  onChange: (patch: Partial<AssistantConfig>) => void;
}

const PRESET_BUTTONS: Array<{ key: AssistantProviderKind; label: string }> = [
  { key: 'openrouter', label: 'OpenRouter' },
  { key: 'gemini', label: 'Google Gemini' },
  { key: 'groq', label: 'Groq Cloud' },
  { key: 'openai-compatible', label: 'OpenAI / Custom' },
  { key: 'ollama', label: 'Ollama Local' },
];

export function AssistantProvidersTab({ config, isDirty, onChange }: AssistantProvidersTabProps) {
  const [healthResult, setHealthResult] = useState<AiAgentHealthCheckResponse | null>(null);

  const providers = config.providers ?? [];
  const orchestration: AssistantOrchestrationConfig = {
    ...DEFAULT_ASSISTANT_ORCHESTRATION,
    ...config.orchestration,
  };

  const healthCheckMutation = useMutation({
    mutationFn: () =>
      runAiAdminHealthCheck({
        draftOrchestration: orchestration,
        draftProviders: providers.filter(
          (p) => p.enabled && p.label.trim() && p.baseUrl.trim() && p.model.trim(),
        ),
      }),
    onSuccess: (res) => {
      setHealthResult(res);
      if (res.overallStatus === 'healthy') {
        toast.success('Health Check hoàn tất: Agent sẵn sàng vận hành!');
      } else if (res.overallStatus === 'degraded') {
        toast.warning('Health Check hoàn tất với cảnh báo — xem chi tiết bên dưới.');
      } else {
        toast.error('Health Check thất bại — kiểm tra lại cấu hình kết nối LLM.');
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
    },
  });

  const updateOrchestration = (patch: Partial<AssistantOrchestrationConfig>) => {
    onChange({ orchestration: { ...orchestration, ...patch } });
  };

  const updateProviders = (next: AssistantProviderConfig[]) => {
    const normalized = next.map((item, idx) => ({ ...item, priority: idx + 1 }));
    onChange({ providers: normalized });
  };

  const handleAddPreset = (kind: AssistantProviderKind) => {
    if (providers.length >= 10) {
      toast.warning('Tối đa 10 kết nối API nhà cung cấp.');
      return;
    }
    const preset = PROVIDER_PRESETS[kind];
    const nextItem: AssistantProviderConfig = {
      apiKey: '',
      baseUrl: preset.baseUrl,
      enabled: true,
      id: `prov-${crypto.randomUUID().slice(0, 8)}`,
      label: `${preset.label} #${providers.length + 1}`,
      model: preset.recommendedModels[0] ?? '',
      priority: providers.length + 1,
      provider: kind,
      role: kind === 'groq' || kind === 'ollama' ? 'fast' : 'general',
      supportsTools: preset.supportsTools,
    };
    updateProviders([...providers, nextItem]);
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= providers.length) {
      return;
    }
    const copy = [...providers];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    updateProviders(copy);
  };

  return (
    <div className="space-y-6">
      {/* Top Health Check & Quick Status Banner */}
      <div className="border-line bg-surface space-y-4 rounded-2xl border p-5 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="bg-accent-soft text-accent flex size-10 shrink-0 items-center justify-center rounded-xl">
              <Activity className="size-5" />
            </div>
            <div>
              <h3 className="text-fg text-sm font-semibold">
                Kiểm tra sức khỏe Agent (Health Check)
              </h3>
              <p className="text-fg-muted mt-0.5 text-xs leading-relaxed">
                Kiểm tra trực tiếp toàn bộ kết nối API bạn đang dùng hoặc bản nháp vừa thêm (kèm
                truy xuất RAG, điều phối công cụ và lớp bảo mật) ngay cả trước khi bấm Lưu.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="drive-primary"
            size="pill-sm"
            shape="pill"
            onClick={() => healthCheckMutation.mutate()}
            disabled={healthCheckMutation.isPending}
          >
            {healthCheckMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Activity className="size-4" />
            )}
            <span>
              {healthCheckMutation.isPending
                ? 'Đang chẩn đoán Agent...'
                : isDirty
                  ? 'Health Check bản nháp'
                  : 'Health Check Agent'}
            </span>
          </Button>
        </div>

        {healthResult && <AssistantHealthCheckPanel result={healthResult} />}
      </div>

      {/* Section 1: AI Orchestration & Anti-Hallucination Controls */}
      <div className="border-line bg-surface space-y-4 rounded-2xl border p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Workflow className="text-accent size-4.5" />
          <div>
            <h3 className="text-fg text-sm font-semibold">
              Điều phối đa Model (AI Orchestration) & Chống bịa
            </h3>
            <p className="text-fg-muted text-xs">
              Cấu hình cách Agent chọn model, nạp tri thức KSTN và kiểm soát độ chính xác câu trả
              lời.
            </p>
          </div>
        </div>

        {/* Routing Strategy Cards */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <button
            type="button"
            onClick={() => updateOrchestration({ routingStrategy: 'priority_fallback' })}
            className={`cursor-pointer rounded-2xl border p-3.5 text-left transition-all ${
              orchestration.routingStrategy === 'priority_fallback'
                ? 'border-accent bg-accent-soft/35 ring-accent/20 ring-2'
                : 'border-line bg-surface hover:bg-surface-2/60'
            }`}
          >
            <div className="flex items-center gap-2">
              <Layers className="text-accent size-4" />
              <span className="text-fg text-xs font-bold">
                Ưu tiên tuần tự + Tự động dự phòng (Failover)
              </span>
            </div>
            <p className="text-fg-muted mt-1 text-[11.5px] leading-relaxed">
              Gọi nhà cung cấp theo đúng thứ tự #1 → #2 → #3. Khi quá tải (429), timeout hay lỗi
              mạng sẽ tự động chuyển sang kết nối kế tiếp không làm gián đoạn người dùng.
            </p>
          </button>

          <button
            type="button"
            onClick={() => updateOrchestration({ routingStrategy: 'smart_routing' })}
            className={`cursor-pointer rounded-2xl border p-3.5 text-left transition-all ${
              orchestration.routingStrategy === 'smart_routing'
                ? 'border-accent bg-accent-soft/35 ring-accent/20 ring-2'
                : 'border-line bg-surface hover:bg-surface-2/60'
            }`}
          >
            <div className="flex items-center gap-2">
              <GitBranch className="text-accent size-4" />
              <span className="text-fg text-xs font-bold">
                Điều phối thông minh (Smart Routing: Nhanh / Chuyên sâu)
              </span>
            </div>
            <p className="text-fg-muted mt-1 text-[11.5px] leading-relaxed">
              Tự phân loại độ phức tạp câu hỏi: câu hỏi thao tác/nhanh gọi model vai trò{' '}
              <strong>Nhanh</strong>; câu hỏi phân tích/ước tính điểm/đa bước gọi model vai trò{' '}
              <strong>Chuyên sâu</strong>.
            </p>
          </button>
        </div>

        {/* Quality & Grounding Toggles */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="bg-surface-2/60 flex cursor-pointer items-start gap-2.5 rounded-xl p-3">
            <input
              type="checkbox"
              checked={orchestration.strictGrounding}
              onChange={(e) => updateOrchestration({ strictGrounding: e.target.checked })}
              className="accent-accent mt-0.5 size-4 shrink-0 rounded"
            />
            <div>
              <p className="text-fg flex items-center gap-1 text-xs font-semibold">
                <ShieldCheck className="text-accent size-3.5" />
                Chống bịa chặt (Strict Grounding)
              </p>
              <p className="text-fg-subtle mt-0.5 text-[11px] leading-snug">
                Bắt buộc bám đúng dữ liệu KSTN & công cụ; tự nói rõ khi chưa có thông tin thay vì
                suy đoán.
              </p>
            </div>
          </label>

          <label className="bg-surface-2/60 flex cursor-pointer items-start gap-2.5 rounded-xl p-3">
            <input
              type="checkbox"
              checked={orchestration.enableHybridPreGrounding}
              onChange={(e) => updateOrchestration({ enableHybridPreGrounding: e.target.checked })}
              className="accent-accent mt-0.5 size-4 shrink-0 rounded"
            />
            <div>
              <p className="text-fg flex items-center gap-1 text-xs font-semibold">
                <Sparkles className="text-accent size-3.5" />
                Nạp tri thức lai (Hybrid RAG)
              </p>
              <p className="text-fg-subtle mt-0.5 text-[11px] leading-snug">
                Nạp sẵn ngữ cảnh BM25 + dữ liệu đúng quyền trước vòng đầu và vẫn cho phép gọi thêm
                công cụ sâu.
              </p>
            </div>
          </label>

          <label className="bg-surface-2/60 flex cursor-pointer items-start gap-2.5 rounded-xl p-3">
            <input
              type="checkbox"
              checked={orchestration.allowEnvFallback}
              onChange={(e) => updateOrchestration({ allowEnvFallback: e.target.checked })}
              className="accent-accent mt-0.5 size-4 shrink-0 rounded"
            />
            <div>
              <p className="text-fg text-xs font-semibold">Dự phòng bằng cấu hình .env</p>
              <p className="text-fg-subtle mt-0.5 text-[11px] leading-snug">
                Nếu toàn bộ API trên giao diện lỗi, tự lùi về provider trong biến môi trường máy
                chủ.
              </p>
            </div>
          </label>
        </div>

        {/* Max Tool Iterations */}
        <div className="bg-surface-2/50 flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-fg text-xs font-semibold">
              Số vòng gọi công cụ tự động tối đa mỗi lượt hỏi
            </p>
            <p className="text-fg-subtle text-[11px]">
              Khuyến nghị 3–4 vòng để AI kịp tra cứu nhiều bước (tiêu chí, hồ sơ, lịch) mà không bị
              lặp vô hạn.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={1}
              max={6}
              step={1}
              value={orchestration.maxToolIterations}
              onChange={(e) =>
                updateOrchestration({ maxToolIterations: Number.parseInt(e.target.value, 10) })
              }
              className="accent-accent h-1.5 w-28 cursor-pointer rounded-lg bg-slate-300 dark:bg-slate-700"
            />
            <span className="border-line bg-surface text-fg min-w-10 rounded-lg border px-2 py-0.5 text-center font-mono text-xs font-bold">
              {orchestration.maxToolIterations}
            </span>
          </div>
        </div>
      </div>

      {/* Section 2: LLM API Connections */}
      <div className="border-line bg-surface space-y-4 rounded-2xl border p-5 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-fg text-sm font-semibold">
              Danh sách Kết nối API LLM ({providers.length}/10)
            </h3>
            <p className="text-fg-muted text-xs">
              Gắn API Key của OpenRouter, Gemini, Groq, OpenAI hoặc Ollama — khóa API được mã hóa
              AES-256-GCM tại máy chủ và không bao giờ lộ ra trình duyệt.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_BUTTONS.map((btn) => (
              <Button
                key={btn.key}
                type="button"
                variant={btn.key === 'openrouter' ? 'drive-tonal' : 'drive-outline'}
                size="xs"
                shape="pill"
                onClick={() => handleAddPreset(btn.key)}
                className="h-8 px-3 text-xs"
              >
                <Plus className="size-3.5" />
                <span>{btn.label}</span>
              </Button>
            ))}
          </div>
        </div>

        {providers.length === 0 ? (
          <div className="bg-surface-2/50 rounded-2xl border border-dashed border-black/12 p-6 text-center dark:border-white/15">
            <p className="text-fg text-sm font-semibold">Chưa có kết nối API nào trên giao diện</p>
            <p className="text-fg-muted mx-auto mt-1 max-w-lg text-xs leading-relaxed">
              Nhấn <strong>+ OpenRouter</strong> (hoặc Gemini / Groq / OpenAI) ở trên để gắn khóa
              API và chọn model mạnh — sau khi lưu, Trợ lý ảo sẽ tự động điều phối và gọi API mới
              ngay lập tức mà không cần khởi động lại máy chủ.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {providers.map((item, idx) => (
              <AssistantProviderCard
                key={item.id}
                index={idx}
                isFirst={idx === 0}
                isLast={idx === providers.length - 1}
                provider={item}
                onChange={(updated) => {
                  const copy = [...providers];
                  copy[idx] = updated;
                  updateProviders(copy);
                }}
                onMove={(dir) => handleMove(idx, dir)}
                onRemove={() => updateProviders(providers.filter((_, i) => i !== idx))}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
