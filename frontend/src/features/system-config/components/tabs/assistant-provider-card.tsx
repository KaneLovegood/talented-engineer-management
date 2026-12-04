'use client';

import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
  Zap,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  listAiAdminProviderModels,
  testAiAdminProvider,
} from '@/features/ai-assistant/ai-assistant.api';
import type { AiDiscoveredModel, AiProviderTestResult } from '@/features/ai-assistant/types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';

import type {
  AssistantProviderConfig,
  AssistantProviderKind,
  AssistantProviderRole,
} from '../../types/system-config.types';

export const PROVIDER_PRESETS: Record<
  AssistantProviderKind,
  { baseUrl: string; label: string; recommendedModels: string[]; supportsTools: boolean }
> = {
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    label: 'Google Gemini',
    recommendedModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    supportsTools: true,
  },
  groq: {
    baseUrl: 'https://api.groq.com/openai/v1',
    label: 'Groq Cloud',
    recommendedModels: ['llama-3.3-70b-versatile', 'qwen/qwen3-32b', 'llama-3.1-8b-instant'],
    supportsTools: true,
  },
  ollama: {
    baseUrl: 'http://localhost:11434',
    label: 'Ollama Local',
    recommendedModels: ['qwen2.5:7b', 'qwen2.5:14b', 'llama3.1:8b'],
    supportsTools: false,
  },
  'openai-compatible': {
    baseUrl: 'https://api.openai.com/v1',
    label: 'OpenAI / Custom API',
    recommendedModels: ['gpt-4o-mini', 'gpt-4o', 'deepseek-chat'],
    supportsTools: true,
  },
  openrouter: {
    baseUrl: 'https://openrouter.ai/api/v1',
    label: 'OpenRouter',
    recommendedModels: [
      'google/gemini-2.5-flash',
      'openai/gpt-4o-mini',
      'anthropic/claude-3.5-sonnet',
      'deepseek/deepseek-chat-v3-0324',
      'meta-llama/llama-3.3-70b-instruct:free',
    ],
    supportsTools: true,
  },
};

interface AssistantProviderCardProps {
  index: number;
  isFirst: boolean;
  isLast: boolean;
  onChange: (updated: AssistantProviderConfig) => void;
  onMove: (direction: 'up' | 'down') => void;
  onRemove: () => void;
  provider: AssistantProviderConfig;
}

export function AssistantProviderCard({
  index,
  isFirst,
  isLast,
  onChange,
  onMove,
  onRemove,
  provider,
}: AssistantProviderCardProps) {
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<AiProviderTestResult | null>(null);
  const [loadingModels, setLoadingModels] = useState(false);
  const [discoveredModels, setDiscoveredModels] = useState<AiDiscoveredModel[]>([]);
  const [modelSearch, setModelSearch] = useState('');
  const [showModelPicker, setShowModelPicker] = useState(false);

  const preset = PROVIDER_PRESETS[provider.provider];
  const needsApiKey = provider.provider !== 'ollama';
  const isClearingKey = provider.apiKey === '__CLEAR__';

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    if (!q) {
      return discoveredModels.slice(0, 40);
    }
    return discoveredModels
      .filter((m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
      .slice(0, 40);
  }, [discoveredModels, modelSearch]);

  const handleProviderKindChange = (nextKind: AssistantProviderKind) => {
    const nextPreset = PROVIDER_PRESETS[nextKind];
    onChange({
      ...provider,
      baseUrl: nextPreset.baseUrl,
      label: provider.label || nextPreset.label,
      model: nextPreset.recommendedModels[0] ?? '',
      provider: nextKind,
      supportsTools: nextPreset.supportsTools,
    });
    setDiscoveredModels([]);
    setTestResult(null);
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testAiAdminProvider({
        apiKey: provider.apiKey && provider.apiKey !== '__CLEAR__' ? provider.apiKey : undefined,
        baseUrl: provider.baseUrl,
        existingProviderId: provider.id,
        model: provider.model,
        provider: provider.provider,
      });
      setTestResult(res);
      if (res.ok) {
        toast.success(`Kết nối ${provider.label} thành công (${res.latencyMs}ms)`);
      } else {
        toast.error(res.error || 'Kiểm tra kết nối thất bại');
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setTesting(false);
    }
  };

  const handleFetchModels = async () => {
    setLoadingModels(true);
    try {
      const res = await listAiAdminProviderModels({
        apiKey: provider.apiKey && provider.apiKey !== '__CLEAR__' ? provider.apiKey : undefined,
        baseUrl: provider.baseUrl,
        existingProviderId: provider.id,
        provider: provider.provider,
      });
      setDiscoveredModels(res.models);
      setShowModelPicker(true);
      if (res.models.length === 0) {
        toast.info('Không tìm thấy model nào từ nhà cung cấp này.');
      } else {
        toast.success(`Đã tải ${res.models.length} model khả dụng.`);
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setLoadingModels(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border p-4 transition-colors ${
        provider.enabled
          ? 'border-line bg-surface shadow-2xs'
          : 'border-line/60 bg-surface-2/40 opacity-80'
      }`}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2">
          <span className="bg-accent-soft text-accent inline-flex size-6 items-center justify-center rounded-full font-mono text-[11px] font-bold">
            #{index + 1}
          </span>
          <span className="text-fg text-sm font-semibold">{provider.label || preset.label}</span>
          <span className="bg-surface-2 text-fg-subtle rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase">
            {provider.provider}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => onMove('up')}
            aria-label="Tăng mức ưu tiên"
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors disabled:opacity-30"
          >
            <ArrowUp className="size-3.5" />
          </button>
          <button
            type="button"
            disabled={isLast}
            onClick={() => onMove('down')}
            aria-label="Giảm mức ưu tiên"
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors disabled:opacity-30"
          >
            <ArrowDown className="size-3.5" />
          </button>

          <label className="relative mx-1 inline-flex cursor-pointer items-center">
            <input
              type="checkbox"
              aria-label={`Bật hoặc tắt ${provider.label}`}
              checked={provider.enabled}
              onChange={(e) => onChange({ ...provider, enabled: e.target.checked })}
              className="peer sr-only"
            />
            <div className="peer bg-surface-3 peer-checked:bg-accent h-5 w-9 rounded-full transition-colors after:absolute after:top-[2px] after:left-[2px] after:size-4 after:rounded-full after:bg-white after:transition-all after:content-[''] peer-checked:after:translate-x-full" />
          </label>

          <button
            type="button"
            onClick={onRemove}
            aria-label={`Xóa kết nối ${provider.label}`}
            className="text-fg-subtle hover:bg-danger-soft hover:text-danger flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Form Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="space-y-1">
          <label className="text-fg-muted text-[11px] font-medium">Tên hiển thị</label>
          <input
            type="text"
            value={provider.label}
            onChange={(e) => onChange({ ...provider, label: e.target.value })}
            placeholder="VD: OpenRouter Chính"
            className="border-line bg-surface text-fg focus:border-accent h-9 w-full rounded-xl border px-3 text-xs outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-fg-muted text-[11px] font-medium">Loại nhà cung cấp</label>
          <select
            value={provider.provider}
            onChange={(e) => handleProviderKindChange(e.target.value as AssistantProviderKind)}
            className="border-line bg-surface text-fg focus:border-accent h-9 w-full rounded-xl border px-3 text-xs outline-none"
          >
            <option value="openrouter">OpenRouter (Đa model)</option>
            <option value="gemini">Google Gemini</option>
            <option value="groq">Groq Cloud (Siêu nhanh)</option>
            <option value="openai-compatible">OpenAI / DeepSeek / Custom API</option>
            <option value="ollama">Ollama Local</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-fg-muted text-[11px] font-medium">Vai trò điều phối</label>
          <select
            value={provider.role}
            onChange={(e) =>
              onChange({ ...provider, role: e.target.value as AssistantProviderRole })
            }
            className="border-line bg-surface text-fg focus:border-accent h-9 w-full rounded-xl border px-3 text-xs outline-none"
          >
            <option value="general">Đa năng (Mọi câu hỏi)</option>
            <option value="fast">Nhanh (Chỉ đường, hỏi đáp gọn)</option>
            <option value="smart">Chuyên sâu (Phân tích, tính điểm, đa bước)</option>
          </select>
        </div>

        <div className="space-y-1 md:col-span-2">
          <label className="text-fg-muted text-[11px] font-medium">Base URL API</label>
          <input
            type="url"
            value={provider.baseUrl}
            onChange={(e) => onChange({ ...provider, baseUrl: e.target.value })}
            placeholder={preset.baseUrl}
            className="border-line bg-surface text-fg focus:border-accent h-9 w-full rounded-xl border px-3 font-mono text-xs outline-none"
          />
        </div>

        {needsApiKey && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-fg-muted flex items-center gap-1 text-[11px] font-medium">
                <KeyRound className="size-3" />
                API Key
              </label>
              {provider.apiKeyConfigured && !isClearingKey && (
                <button
                  type="button"
                  onClick={() => onChange({ ...provider, apiKey: '__CLEAR__' })}
                  className="text-danger cursor-pointer text-[10px] font-medium hover:underline"
                >
                  Xóa key
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={isClearingKey ? '' : (provider.apiKey ?? '')}
                onChange={(e) => onChange({ ...provider, apiKey: e.target.value })}
                placeholder={
                  isClearingKey
                    ? 'Sẽ xóa key khi lưu...'
                    : provider.apiKeyConfigured
                      ? `Đã lưu (${provider.apiKeyMask || '••••'}) — để trống để giữ nguyên`
                      : 'Nhập khóa API (VD: sk-or-v1-...)'
                }
                className="border-line bg-surface text-fg focus:border-accent h-9 w-full rounded-xl border pr-9 pl-3 font-mono text-xs outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Ẩn API Key' : 'Hiện API Key'}
                className="text-fg-subtle hover:text-fg absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer"
              >
                {showKey ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Model Selection & Live Discovery */}
      <div className="mt-3 space-y-2">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <label className="text-fg-muted text-[11px] font-medium">Model ID</label>
            <input
              type="text"
              value={provider.model}
              onChange={(e) => onChange({ ...provider, model: e.target.value })}
              placeholder={preset.recommendedModels[0]}
              className="border-line bg-surface text-fg focus:border-accent h-9 w-full rounded-xl border px-3 font-mono text-xs outline-none"
            />
          </div>

          <Button
            type="button"
            variant="drive-outline"
            size="sm"
            shape="pill"
            onClick={() => void handleFetchModels()}
            disabled={loadingModels}
            className="h-9"
          >
            <RefreshCw className={`size-3.5 ${loadingModels ? 'animate-spin' : ''}`} />
            <span>Tải danh sách model</span>
          </Button>

          <Button
            type="button"
            variant="drive-tonal"
            size="sm"
            shape="pill"
            onClick={() => void handleTestConnection()}
            disabled={testing || !provider.model.trim() || !provider.baseUrl.trim()}
            className="h-9"
          >
            {testing ? <Loader2 className="size-3.5 animate-spin" /> : <Zap className="size-3.5" />}
            <span>{testing ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}</span>
          </Button>
        </div>

        {/* Recommended Quick Picks */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-fg-subtle text-[10.5px]">Gợi ý nhanh:</span>
          {preset.recommendedModels.map((modelId) => (
            <button
              key={modelId}
              type="button"
              onClick={() => onChange({ ...provider, model: modelId })}
              className={`cursor-pointer rounded-full px-2 py-0.5 font-mono text-[10.5px] transition-colors ${
                provider.model === modelId
                  ? 'bg-accent text-white'
                  : 'bg-surface-2 text-fg-muted hover:bg-accent-soft hover:text-accent'
              }`}
            >
              {modelId}
            </button>
          ))}
        </div>

        {/* Live Discovered Models Dropdown */}
        {showModelPicker && discoveredModels.length > 0 && (
          <div className="bg-surface-2/60 space-y-2 rounded-xl p-2.5">
            <div className="flex items-center gap-2">
              <div className="bg-surface flex flex-1 items-center gap-1.5 rounded-lg border border-black/8 px-2.5 py-1 dark:border-white/10">
                <Search className="text-fg-subtle size-3.5" />
                <input
                  type="text"
                  value={modelSearch}
                  onChange={(e) => setModelSearch(e.target.value)}
                  placeholder="Lọc theo tên model (VD: gemini, claude, deepseek, free)..."
                  className="text-fg w-full bg-transparent text-xs outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowModelPicker(false)}
                className="text-fg-subtle hover:text-fg cursor-pointer text-xs font-medium"
              >
                Đóng
              </button>
            </div>
            <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
              {filteredModels.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onChange({ ...provider, model: item.id });
                    setShowModelPicker(false);
                  }}
                  className="hover:bg-surface flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-fg truncate font-mono text-[11px] font-semibold">
                      {item.id}
                    </p>
                    {item.name !== item.id && (
                      <p className="text-fg-subtle truncate text-[10px]">{item.name}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {item.isFree && (
                      <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Miễn phí
                      </span>
                    )}
                    {item.contextLength && (
                      <span className="text-fg-subtle font-mono text-[10px]">
                        {Math.round(item.contextLength / 1000)}k ctx
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Toggle + Live Ping Result */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-black/6 pt-2.5 dark:border-white/8">
        <label className="text-fg-muted flex cursor-pointer items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={provider.supportsTools ?? provider.provider !== 'ollama'}
            onChange={(e) => onChange({ ...provider, supportsTools: e.target.checked })}
            className="accent-accent size-3.5 rounded"
          />
          <span>Cho phép tự động gọi công cụ KSTN (Function Calling / Agentic Tools)</span>
        </label>

        {testResult && (
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              testResult.ok
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                : 'bg-danger-soft text-danger'
            }`}
          >
            {testResult.ok ? (
              <>
                <CheckCircle2 className="size-3.5" />
                <span>
                  Kết nối OK ({testResult.latencyMs}ms): &quot;{testResult.replyPreview}&quot;
                </span>
              </>
            ) : (
              <>
                <XCircle className="size-3.5" />
                <span className="max-w-72 truncate">{testResult.error}</span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
