'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coins,
  Cpu,
  Database,
  Loader2,
  MessageSquare,
  Plug,
  RefreshCw,
  SlidersHorizontal,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  XCircle,
} from 'lucide-react';
import React, { useState } from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FormSkeleton } from '@/components/ui/skeleton';
import {
  clearAiAdminCache,
  getAiAdminAnalytics,
  runAiAdminHealthCheck,
} from '@/features/ai-assistant/ai-assistant.api';
import type { AiAgentHealthCheckResponse } from '@/features/ai-assistant/types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';

import type { AssistantConfig } from '../../types/system-config.types';
import { AssistantHealthCheckPanel } from './assistant-health-check-panel';
import { AssistantProvidersModal } from './assistant-providers-modal';

interface AssistantAnalyticsTabProps {
  config: AssistantConfig;
  isDirty: boolean;
  isSaving: boolean;
  onChange: (patch: Partial<AssistantConfig>) => void;
  onReset: () => void;
  onSave: () => void;
}

const ROLE_LABELS: Record<'general' | 'fast' | 'smart', string> = {
  fast: 'Nhanh',
  general: 'Đa năng',
  smart: 'Chuyên sâu',
};

function formatCompactTokens(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}K`;
  }
  return String(value);
}

export function AssistantAnalyticsTab({
  config,
  isDirty,
  isSaving,
  onChange,
  onReset,
  onSave,
}: AssistantAnalyticsTabProps) {
  const queryClient = useQueryClient();
  const [healthResult, setHealthResult] = useState<AiAgentHealthCheckResponse | null>(null);
  const [providersModalOpen, setProvidersModalOpen] = useState(false);

  const analyticsQuery = useQuery({
    queryFn: getAiAdminAnalytics,
    queryKey: ['ai-assistant', 'admin', 'analytics'],
    staleTime: 15_000,
  });

  const healthCheckMutation = useMutation({
    mutationFn: () => runAiAdminHealthCheck(),
    onSuccess: (res) => {
      setHealthResult(res);
      void queryClient.invalidateQueries({ queryKey: ['ai-assistant', 'admin', 'analytics'] });
      if (res.overallStatus === 'healthy') {
        toast.success('Health Check thành công: Agent đang hoạt động ổn định!');
      } else if (res.overallStatus === 'degraded') {
        toast.warning('Health Check hoàn tất có cảnh báo — xem chi tiết bên dưới.');
      } else {
        toast.error('Health Check lỗi — không có kết nối LLM nào phản hồi.');
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
    },
  });

  const clearCacheMutation = useMutation({
    mutationFn: clearAiAdminCache,
    onSuccess: (res) => {
      toast.success(`Đã xóa toàn bộ bộ nhớ đệm Trợ lý ảo (phiên bản v${res.version})`);
      void queryClient.invalidateQueries({ queryKey: ['ai-assistant', 'admin', 'analytics'] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
    },
  });

  if (analyticsQuery.isLoading) {
    return <FormSkeleton label="Đang tải thống kê vận hành Trợ lý ảo..." />;
  }

  const data = analyticsQuery.data;
  if (!data) {
    return (
      <div className="border-line bg-surface rounded-2xl border p-6 text-center text-xs">
        Không thể tải dữ liệu thống kê Trợ lý ảo.
      </div>
    );
  }

  const totalCacheLookups = data.cache.hits + data.cache.misses;
  const hitRate =
    totalCacheLookups > 0 ? Math.round((data.cache.hits / totalCacheLookups) * 100) : null;

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border-line bg-surface rounded-2xl border p-4 shadow-xs">
          <div className="text-fg-muted flex items-center justify-between text-xs">
            <span>Hội thoại (30 ngày)</span>
            <MessageSquare className="text-accent size-4" />
          </div>
          <p className="text-fg mt-2 text-2xl font-bold">
            {data.usageLast30Days.totalConversations}
          </p>
          <p className="text-fg-subtle mt-1 text-[11px]">
            {data.usageLast30Days.totalUserMessages} câu hỏi ·{' '}
            {data.usageLast30Days.totalAssistantReplies} phản hồi
          </p>
        </div>

        <div className="border-line bg-surface rounded-2xl border p-4 shadow-xs">
          <div className="text-fg-muted flex items-center justify-between text-xs">
            <span>Độ trễ trung bình</span>
            <Clock className="text-accent size-4" />
          </div>
          <p className="text-fg mt-2 text-2xl font-bold">
            {data.usageLast30Days.avgLatencyMs !== null
              ? `${(data.usageLast30Days.avgLatencyMs / 1000).toFixed(2)}s`
              : '—'}
          </p>
          <p className="text-fg-subtle mt-1 text-[11px]">
            {data.knowledgeBase.totalChunks} đoạn tri thức ({data.knowledgeBase.customDocCount} tài
            liệu động)
          </p>
        </div>

        <div className="border-line bg-surface rounded-2xl border p-4 shadow-xs">
          <div className="text-fg-muted flex items-center justify-between text-xs">
            <span>Tỉ lệ hài lòng</span>
            <ThumbsUp className="size-4 text-emerald-600" />
          </div>
          <p className="text-fg mt-2 text-2xl font-bold">
            {data.feedback.satisfactionRate !== null ? `${data.feedback.satisfactionRate}%` : '—'}
          </p>
          <p className="text-fg-subtle mt-1 text-[11px]">
            {data.feedback.upCount} hữu ích · {data.feedback.downCount} chưa tốt
          </p>
        </div>

        <div className="border-line bg-surface rounded-2xl border p-4 shadow-xs">
          <div className="text-fg-muted flex items-center justify-between text-xs">
            <span>Bộ nhớ đệm Q&A</span>
            <Database className="text-accent size-4" />
          </div>
          <p className="text-fg mt-2 text-2xl font-bold">
            {hitRate !== null ? `${hitRate}% hit` : `${data.cache.localEntries} mục`}
          </p>
          <p className="text-fg-subtle mt-1 text-[11px]">
            {data.cache.redisReady ? 'Redis đang kết nối' : 'Chế độ RAM cục bộ'} · v
            {data.cache.version}
          </p>
        </div>
      </div>

      {/* Provider Health & Ops Controls */}
      <div className="border-line bg-surface space-y-4 rounded-2xl border p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Cpu className="text-accent size-5 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-fg text-sm font-semibold">Nhà cung cấp LLM & Bộ nhớ đệm</h3>
              <p className="text-fg-muted text-xs">
                Điều phối:{' '}
                <strong className="font-semibold">
                  {data.provider.orchestrationStrategy === 'smart_routing'
                    ? 'Thông minh (Nhanh / Chuyên sâu)'
                    : 'Ưu tiên tuần tự & Dự phòng'}
                </strong>{' '}
                · Đang dùng:{' '}
                <strong className="font-mono">
                  {data.provider.activeProvider} ({data.provider.activeModel})
                </strong>
              </p>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              disabled={healthCheckMutation.isPending || clearCacheMutation.isPending}
              className="bg-drive-blue text-drive-blue-on hover:bg-drive-blue-hover focus-visible:ring-accent/40 inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-semibold shadow-2xs transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {healthCheckMutation.isPending || clearCacheMutation.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <SlidersHorizontal className="size-3.5" />
              )}
              <span>
                {healthCheckMutation.isPending
                  ? 'Đang kiểm tra...'
                  : clearCacheMutation.isPending
                    ? 'Đang xóa cache...'
                    : 'Quản lý & Tác vụ'}
              </span>
              <ChevronDown className="size-3.5 opacity-80" />
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="min-w-[230px]">
              <DropdownMenuItem onClick={() => setProvidersModalOpen(true)}>
                <Plug className="text-accent size-3.5 shrink-0" />
                <span>Cấu hình API & Điều phối</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={healthCheckMutation.isPending}
                onClick={() => healthCheckMutation.mutate()}
              >
                <Activity className="text-accent size-3.5 shrink-0" />
                <span>Kiểm tra sức khỏe (Health Check)</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={analyticsQuery.isFetching}
                onClick={() => void analyticsQuery.refetch()}
              >
                <RefreshCw
                  className={`text-fg-muted size-3.5 shrink-0 ${analyticsQuery.isFetching ? 'animate-spin' : ''}`}
                />
                <span>Làm mới trạng thái</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                destructive
                disabled={clearCacheMutation.isPending}
                onClick={() => clearCacheMutation.mutate()}
              >
                <Trash2 className="size-3.5 shrink-0" />
                <span>Xóa bộ nhớ đệm AI</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {healthResult && <AssistantHealthCheckPanel result={healthResult} />}

        {data.provider.candidates.length === 0 ? (
          <div className="border-line/60 bg-surface-2/50 text-fg-muted rounded-xl border p-3 text-xs">
            Chưa cấu hình API LLM ngoài — hệ thống đang chạy bằng chế độ tra cứu nội bộ. Mở{' '}
            <strong>Quản lý & Tác vụ → Cấu hình API & Điều phối</strong> để gắn OpenRouter, Gemini
            hoặc Groq.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {data.provider.candidates.map((cand) => {
              const displayLabel = cand.label.replace(/\s*\(\.env\)\s*/gi, '').trim();
              return (
                <div
                  key={cand.id}
                  className="border-line/70 bg-surface-2/40 flex items-start justify-between gap-2 rounded-xl border p-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Activity className="text-accent size-3.5 shrink-0" />
                      <span className="text-fg truncate text-xs font-bold">{displayLabel}</span>
                      <span className="bg-accent-soft/75 text-accent rounded-full px-1.5 py-0.5 text-[10px] font-semibold">
                        {ROLE_LABELS[cand.role]}
                      </span>
                      <span className="bg-surface text-fg-subtle rounded-full px-1.5 py-0.5 text-[10px]">
                        {cand.source === 'admin' ? 'Tùy chỉnh' : 'Mặc định'}
                      </span>
                    </div>
                    <p className="text-fg-muted mt-1 truncate font-mono text-[11px]">
                      {cand.provider} · {cand.model}
                    </p>
                    {cand.lastError && (
                      <p className="text-danger mt-1 line-clamp-2 text-[10px]">{cand.lastError}</p>
                    )}
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      cand.status === 'healthy'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {cand.status === 'healthy' ? (
                      <CheckCircle2 className="size-3" />
                    ) : (
                      <XCircle className="size-3" />
                    )}
                    {cand.status === 'healthy' ? 'Sẵn sàng' : 'Tạm nghỉ'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <AssistantProvidersModal
        config={config}
        isDirty={isDirty}
        isOpen={providersModalOpen}
        isSaving={isSaving}
        onChange={onChange}
        onClose={() => setProvidersModalOpen(false)}
        onReset={onReset}
        onSave={onSave}
      />

      {/* Token Usage Breakdown (Last 30 Days) */}
      <div className="border-line bg-surface space-y-4 rounded-2xl border p-5 shadow-xs">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Coins className="text-accent size-4.5" />
            <div>
              <h3 className="text-fg text-sm font-semibold">Thống kê Token tiêu thụ (30 ngày)</h3>
              <p className="text-fg-muted text-xs">Ghi nhận thực tế từ các nhà cung cấp.</p>
            </div>
          </div>
          {data.tokenUsageLast30Days && data.tokenUsageLast30Days.totalTokens > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="bg-surface-2 text-fg rounded-full px-3 py-1 font-semibold tabular-nums">
                Tổng: {formatCompactTokens(data.tokenUsageLast30Days.totalTokens)} token
              </span>
              <span className="bg-surface-2/70 text-fg-muted rounded-full px-2.5 py-1 tabular-nums">
                Đầu vào: {formatCompactTokens(data.tokenUsageLast30Days.promptTokens)}
              </span>
              <span className="bg-surface-2/70 text-fg-muted rounded-full px-2.5 py-1 tabular-nums">
                Đầu ra: {formatCompactTokens(data.tokenUsageLast30Days.completionTokens)}
              </span>
            </div>
          )}
        </div>

        {!data.tokenUsageLast30Days || data.tokenUsageLast30Days.byModel.length === 0 ? (
          <p className="text-fg-subtle py-4 text-center text-xs">
            Chưa có dữ liệu token trong 30 ngày gần đây (sẽ tự động cập nhật sau các lượt hỏi LLM).
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {data.tokenUsageLast30Days.byModel.map((row) => {
              const ratio =
                data.tokenUsageLast30Days && data.tokenUsageLast30Days.totalTokens > 0
                  ? Math.max(
                      4,
                      Math.round((row.totalTokens / data.tokenUsageLast30Days.totalTokens) * 100),
                    )
                  : 100;
              return (
                <div
                  key={`${row.provider}-${row.model}`}
                  className="border-line/70 bg-surface-2/40 space-y-1.5 rounded-xl border p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-fg truncate font-mono font-semibold">{row.model}</span>
                    <span className="text-fg shrink-0 font-bold tabular-nums">
                      {formatCompactTokens(row.totalTokens)}
                    </span>
                  </div>
                  <div className="bg-surface-3/70 h-1.5 w-full overflow-hidden rounded-full">
                    <div
                      className="bg-drive-blue h-full rounded-full"
                      style={{ width: `${ratio}%` }}
                    />
                  </div>
                  <div className="text-fg-subtle flex items-center justify-between text-[11px]">
                    <span>{row.provider}</span>
                    <span className="tabular-nums">{row.requests} lượt gọi</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Downvoted Feedback Table */}
      <div className="border-line bg-surface space-y-3 rounded-2xl border p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <ThumbsDown className="text-danger size-4.5" />
          <div>
            <h3 className="text-fg text-sm font-semibold">
              Câu trả lời bị đánh giá chưa tốt gần đây ({data.feedback.recentDownvoted.length})
            </h3>
            <p className="text-fg-muted text-xs">
              Dùng danh sách này để bổ sung tài liệu vào Kho tri thức động hoặc điều chỉnh Chỉ đạo
              hành vi.
            </p>
          </div>
        </div>

        {data.feedback.recentDownvoted.length === 0 ? (
          <p className="text-fg-subtle py-6 text-center text-xs">
            Chưa có phản hồi tiêu cực nào được ghi nhận.
          </p>
        ) : (
          <div className="border-line/70 overflow-x-auto rounded-xl border">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-line/70 bg-surface-2/70 border-b">
                  <th className="text-fg px-3 py-2 font-semibold">Câu hỏi người dùng</th>
                  <th className="text-fg px-3 py-2 font-semibold">Trích đoạn trả lời</th>
                  <th className="text-fg px-3 py-2 font-semibold">Góp ý</th>
                  <th className="text-fg px-3 py-2 font-semibold whitespace-nowrap">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-line/60 divide-y">
                {data.feedback.recentDownvoted.map((item) => (
                  <tr key={item.messageId} className="hover:bg-surface-2/40">
                    <td className="text-fg max-w-xs px-3 py-2.5 align-top font-medium">
                      {item.userQuestion}
                    </td>
                    <td className="text-fg-muted max-w-sm px-3 py-2.5 align-top">
                      {item.assistantExcerpt}
                    </td>
                    <td className="text-danger max-w-xs px-3 py-2.5 align-top">
                      {item.comment || <span className="text-fg-subtle italic">Không ghi chú</span>}
                    </td>
                    <td className="text-fg-subtle px-3 py-2.5 align-top whitespace-nowrap">
                      {new Date(item.createdAt).toLocaleString('vi-VN', {
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                        month: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
