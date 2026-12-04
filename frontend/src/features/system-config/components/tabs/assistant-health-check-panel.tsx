'use client';

import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  ShieldCheck,
  Workflow,
  XCircle,
} from 'lucide-react';
import React from 'react';

import type { AiAgentHealthCheckResponse } from '@/features/ai-assistant/types';

interface AssistantHealthCheckPanelProps {
  result: AiAgentHealthCheckResponse;
}

const ROLE_LABELS: Record<'general' | 'fast' | 'smart', string> = {
  fast: 'Tốc độ nhanh',
  general: 'Đa năng',
  smart: 'Chuyên sâu',
};

export function AssistantHealthCheckPanel({ result }: AssistantHealthCheckPanelProps) {
  const bannerStyle =
    result.overallStatus === 'healthy'
      ? 'border-emerald-500/30 bg-emerald-500/8 text-emerald-800 dark:text-emerald-300'
      : result.overallStatus === 'degraded'
        ? 'border-amber-500/30 bg-amber-500/8 text-amber-800 dark:text-amber-300'
        : 'border-danger/30 bg-danger-soft text-danger';

  const BannerIcon =
    result.overallStatus === 'healthy'
      ? CheckCircle2
      : result.overallStatus === 'degraded'
        ? AlertTriangle
        : XCircle;

  const overallTitle =
    result.overallStatus === 'healthy'
      ? 'Agent khỏe mạnh & Sẵn sàng vận hành'
      : result.overallStatus === 'degraded'
        ? 'Agent hoạt động nhưng có cảnh báo'
        : 'Agent không thể kết nối LLM';

  const layerChecks = [
    {
      detail: result.checks.orchestration.detail,
      icon: Workflow,
      label: 'Điều phối & Chống bịa',
      status: result.checks.orchestration.status,
    },
    {
      detail: `${result.checks.knowledgeBase.detail} (${result.checks.knowledgeBase.probeLatencyMs}ms)`,
      icon: BookOpen,
      label: 'Kho tri thức RAG (BM25)',
      status: result.checks.knowledgeBase.status,
    },
    {
      detail: result.checks.cache.detail,
      icon: Database,
      label: 'Bộ nhớ đệm Q&A',
      status: result.checks.cache.status,
    },
    {
      detail: result.checks.securityGuard.detail,
      icon: ShieldCheck,
      label: 'Bảo mật & Phân quyền RBAC',
      status: result.checks.securityGuard.status,
    },
  ] as const;

  return (
    <div className="bg-surface space-y-4 rounded-2xl border border-black/8 p-4 dark:border-white/10">
      {/* Overall Verdict Banner */}
      <div
        className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3.5 ${bannerStyle}`}
      >
        <div className="flex min-w-0 items-start gap-2.5">
          <BannerIcon className="mt-0.5 size-4.5 shrink-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold">{overallTitle}</p>
              <span className="rounded-full bg-black/8 px-2 py-0.5 text-[10px] font-semibold dark:bg-white/12">
                {result.isDraftConfig ? 'Bản nháp sắp dùng (chưa lưu)' : 'Cấu hình đang chạy'}
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed opacity-90">{result.summary}</p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/6 px-2.5 py-1 font-mono text-[11px] font-semibold dark:bg-white/10">
          <Clock className="size-3" />
          {(result.totalLatencyMs / 1000).toFixed(2)}s
        </span>
      </div>

      {/* Live Provider Ping Matrix */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <Cpu className="text-accent size-3.5" />
          <p className="text-fg text-xs font-semibold">
            Kết quả ping trực tiếp các kết nối LLM ({result.providers.length})
          </p>
        </div>

        {result.providers.length === 0 ? (
          <p className="bg-surface-2/70 text-fg-muted rounded-xl px-3.5 py-2.5 text-xs">
            Không có nhà cung cấp LLM nào đang bật — Agent sẽ dùng chế độ tra cứu nội bộ
            (local-fallback).
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {result.providers.map((item, idx) => (
              <div
                key={item.id}
                className="bg-surface-2/60 flex items-start justify-between gap-2.5 rounded-xl p-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="bg-surface text-fg-subtle rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      #{idx + 1}
                    </span>
                    <span className="text-fg truncate text-xs font-semibold">
                      {item.label.replace(/\s*\(\.env\)\s*/gi, '').trim()}
                    </span>
                    <span className="bg-accent-soft/80 text-accent rounded-full px-2 py-0.5 text-[10px] font-semibold">
                      {ROLE_LABELS[item.role]}
                    </span>
                    <span className="bg-surface text-fg-subtle rounded-full px-2 py-0.5 text-[10px] font-medium">
                      {item.source === 'admin' ? 'Tùy chỉnh' : 'Mặc định'}
                    </span>
                  </div>
                  <p className="text-fg-muted truncate font-mono text-[11px]">
                    {item.provider} · {item.model}
                  </p>
                  {item.ok ? (
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      Phản hồi: &quot;{item.replyPreview}&quot; · {item.latencyMs}ms
                      {item.supportsTools ? ' · Gọi công cụ: Bật' : ''}
                    </p>
                  ) : (
                    <p className="text-danger line-clamp-2 text-[11px]">{item.error}</p>
                  )}
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    item.ok
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                      : 'bg-danger-soft text-danger'
                  }`}
                >
                  {item.ok ? <CheckCircle2 className="size-3" /> : <XCircle className="size-3" />}
                  {item.ok ? 'Thông suốt' : 'Lỗi'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* System Layer Diagnostics */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {layerChecks.map((chk) => {
          const Icon = chk.icon;
          const badgeClass =
            chk.status === 'pass'
              ? 'text-emerald-600 dark:text-emerald-400'
              : chk.status === 'warn'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-danger';
          return (
            <div
              key={chk.label}
              className="bg-surface-2/50 flex items-start gap-2.5 rounded-xl px-3 py-2.5"
            >
              <Icon className={`mt-0.5 size-4 shrink-0 ${badgeClass}`} />
              <div className="min-w-0">
                <p className="text-fg text-xs font-semibold">{chk.label}</p>
                <p className="text-fg-muted mt-0.5 text-[11px] leading-snug">{chk.detail}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
