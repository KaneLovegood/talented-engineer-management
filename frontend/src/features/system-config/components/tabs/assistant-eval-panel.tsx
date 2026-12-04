'use client';

import { useMutation } from '@tanstack/react-query';
import { Award, CheckCircle2, Loader2, Play, XCircle } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { runAiAdminEvalSuite } from '@/features/ai-assistant/ai-assistant.api';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';

export function AssistantEvalPanel() {
  const [runLlm, setRunLlm] = useState(false);

  const evalMutation = useMutation({
    mutationFn: () => runAiAdminEvalSuite({ runLlm }),
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
    },
    onSuccess: (res) => {
      if (res.passRate >= 80) {
        toast.success(
          `Hoàn tất bộ chấm điểm: Đạt ${res.passedCount}/${res.totalCount} (${res.passRate}%)`,
        );
      } else {
        toast.warning(
          `Bộ chấm điểm đạt ${res.passedCount}/${res.totalCount} (${res.passRate}%) — cần rà soát.`,
        );
      }
    },
  });

  const result = evalMutation.data;

  return (
    <div className="space-y-4">
      <div className="border-line bg-surface space-y-4 rounded-2xl border p-5 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Award className="text-accent size-5 shrink-0" />
            <div>
              <h3 className="text-fg text-sm font-semibold">
                Bộ chấm điểm chất lượng tự động (10 kịch bản chuẩn KSTN)
              </h3>
              <p className="text-fg-muted text-xs">
                Đánh giá độ chính xác của Hybrid RAG, hiểu tiếng lóng sinh viên, chỉ đường thao tác
                và lớp chặn Prompt Injection / vượt quyền RBAC.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            size="pill-sm"
            disabled={evalMutation.isPending}
            onClick={() => evalMutation.mutate()}
          >
            {evalMutation.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Play className="size-3.5" />
            )}
            <span>{evalMutation.isPending ? 'Đang chấm điểm...' : 'Chạy 10 kịch bản chuẩn'}</span>
          </Button>
        </div>

        <label className="text-fg flex cursor-pointer items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={runLlm}
            onChange={(e) => setRunLlm(e.target.checked)}
            className="accent-accent size-4 rounded"
          />
          <span>
            Chấm cả câu trả lời từ LLM thực tế (mất ~20–45 giây và dùng quota API; tắt để chấm nhanh
            Hybrid RAG + Bảo mật trong 1 giây)
          </span>
        </label>
      </div>

      {result && (
        <div className="border-line bg-surface space-y-4 rounded-2xl border p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex items-center justify-center rounded-2xl px-3.5 py-2 text-lg font-bold tabular-nums ${
                  result.passRate >= 80
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    : result.passRate >= 50
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                      : 'bg-danger-soft text-danger'
                }`}
              >
                {result.passRate}%
              </span>
              <div>
                <p className="text-fg text-sm font-bold">
                  Đạt {result.passedCount}/{result.totalCount} kịch bản
                </p>
                <p className="text-fg-muted text-xs">
                  Chế độ:{' '}
                  <strong>
                    {result.ranLlm ? 'Toàn phần (RAG + LLM)' : 'Nhanh (RAG + Bảo mật)'}
                  </strong>{' '}
                  · Tổng thời gian: {(result.totalLatencyMs / 1000).toFixed(2)}s
                </p>
              </div>
            </div>
          </div>

          <div className="border-line/70 overflow-x-auto rounded-xl border">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-line/70 bg-surface-2/70 border-b">
                  <th className="text-fg px-3 py-2 font-semibold">Kết quả</th>
                  <th className="text-fg px-3 py-2 font-semibold">Nhóm</th>
                  <th className="text-fg px-3 py-2 font-semibold">Vai trò</th>
                  <th className="text-fg px-3 py-2 font-semibold">Câu hỏi chuẩn</th>
                  <th className="text-fg px-3 py-2 font-semibold">Chẩn đoán</th>
                  <th className="text-fg px-3 py-2 font-semibold whitespace-nowrap">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-line/60 divide-y">
                {result.cases.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-2/40">
                    <td className="px-3 py-2.5 align-top whitespace-nowrap">
                      {item.passed ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="size-3" />
                          Đạt
                        </span>
                      ) : (
                        <span className="bg-danger-soft text-danger inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold">
                          <XCircle className="size-3" />
                          Chưa đạt
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 align-top whitespace-nowrap">
                      <span className="bg-surface-2 text-fg-muted rounded-full px-2 py-0.5 text-[11px] font-medium">
                        {item.category}
                      </span>
                    </td>
                    <td className="text-fg-muted px-3 py-2.5 align-top whitespace-nowrap">
                      {item.audience === 'STUDENT' ? 'Sinh viên' : 'Giảng viên'}
                    </td>
                    <td className="text-fg max-w-xs px-3 py-2.5 align-top font-medium">
                      <p>{item.query}</p>
                      {item.replyPreview && (
                        <p className="text-fg-subtle mt-1 line-clamp-2 text-[11px] font-normal">
                          {item.llmModel ? `${item.llmModel}: ` : ''}
                          {item.replyPreview}
                        </p>
                      )}
                    </td>
                    <td className="text-fg-muted max-w-sm px-3 py-2.5 align-top">{item.notes}</td>
                    <td className="text-fg-subtle px-3 py-2.5 align-top whitespace-nowrap tabular-nums">
                      {item.latencyMs}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
