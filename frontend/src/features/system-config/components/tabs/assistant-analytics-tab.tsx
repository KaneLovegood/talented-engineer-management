'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  MessageSquare,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  XCircle,
} from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { FormSkeleton } from '@/components/ui/skeleton';
import { clearAiAdminCache, getAiAdminAnalytics } from '@/features/ai-assistant/ai-assistant.api';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';

export function AssistantAnalyticsTab() {
  const queryClient = useQueryClient();

  const analyticsQuery = useQuery({
    queryFn: getAiAdminAnalytics,
    queryKey: ['ai-assistant', 'admin', 'analytics'],
    staleTime: 15_000,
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="text-accent size-5" />
            <div>
              <h3 className="text-fg text-sm font-semibold">
                Trạng thái Nhà cung cấp LLM & Bộ nhớ đệm
              </h3>
              <p className="text-fg-muted text-xs">
                Chế độ: <strong className="font-mono">{data.provider.mode}</strong> · Chính:{' '}
                <strong className="font-mono">
                  {data.provider.activeProvider} ({data.provider.activeModel})
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="drive-outline"
              size="sm"
              shape="pill"
              onClick={() => void analyticsQuery.refetch()}
              disabled={analyticsQuery.isFetching}
            >
              <RefreshCw
                className={`size-3.5 ${analyticsQuery.isFetching ? 'animate-spin' : ''}`}
              />
              <span>Làm mới</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              shape="pill"
              onClick={() => clearCacheMutation.mutate()}
              disabled={clearCacheMutation.isPending}
            >
              <Trash2 className="size-3.5" />
              <span>{clearCacheMutation.isPending ? 'Đang xóa...' : 'Xóa bộ nhớ đệm AI'}</span>
            </Button>
          </div>
        </div>

        {data.provider.candidates.length === 0 ? (
          <div className="border-line/60 bg-surface-2/50 text-fg-muted rounded-xl border p-3 text-xs">
            Chưa cấu hình API Key LLM ngoài — hệ thống đang chạy bằng chế độ tra cứu nội bộ
            (local-fallback).
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {data.provider.candidates.map((cand) => (
              <div
                key={cand.provider}
                className="border-line/70 bg-surface-2/40 flex items-start justify-between gap-2 rounded-xl border p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Activity className="text-accent size-3.5" />
                    <span className="text-fg text-xs font-bold uppercase">{cand.provider}</span>
                  </div>
                  <p className="text-fg-muted mt-0.5 truncate font-mono text-[11px]">
                    {cand.model}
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
            ))}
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
