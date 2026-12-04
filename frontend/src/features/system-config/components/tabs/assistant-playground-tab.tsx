'use client';

import { useMutation } from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  Compass,
  FlaskConical,
  Loader2,
  Play,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { runAiAdminPlayground } from '@/features/ai-assistant/ai-assistant.api';
import { AiMarkdownContent } from '@/features/ai-assistant/components/ai-markdown-content';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';

import { AssistantEvalPanel } from './assistant-eval-panel';

const SAMPLE_PATHS = [
  { label: 'Trang chủ', value: '/dashboard' },
  { label: 'Đợt xét tuyển (Sinh viên)', value: '/dashboard/cycles' },
  { label: 'Hồ sơ xét tuyển', value: '/dashboard/applications' },
  { label: 'Kho thành tích cá nhân', value: '/dashboard/achievements' },
  { label: 'Đợt xét duyệt (Giảng viên)', value: '/dashboard/admission-cycles' },
  { label: 'Tiêu chí đánh giá', value: '/dashboard/scoring' },
  { label: 'Chương trình & Lớp học', value: '/dashboard/programs' },
  { label: 'Thông tin hệ thống', value: '/dashboard/system-config' },
];

export function AssistantPlaygroundTab() {
  const [mode, setMode] = useState<'single' | 'eval'>('single');
  const [audience, setAudience] = useState<'STUDENT' | 'STAFF'>('STUDENT');
  const [currentPath, setCurrentPath] = useState('/dashboard');
  const [query, setQuery] = useState('');
  const [runLlm, setRunLlm] = useState(false);

  const playgroundMutation = useMutation({
    mutationFn: () =>
      runAiAdminPlayground({
        audience,
        currentPath,
        query: query.trim(),
        runLlm,
      }),
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
    },
  });

  const result = playgroundMutation.data;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!query.trim() || playgroundMutation.isPending) {
      return;
    }
    playgroundMutation.mutate();
  };

  return (
    <div className="space-y-5">
      <div className="bg-surface-2/75 inline-flex flex-wrap items-center gap-1 rounded-full border border-black/8 p-1 dark:border-white/10">
        <button
          type="button"
          onClick={() => setMode('single')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            mode === 'single' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted hover:text-fg'
          }`}
        >
          <FlaskConical className="size-3.5" />
          <span>Kiểm thử từng câu</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('eval')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            mode === 'eval' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted hover:text-fg'
          }`}
        >
          <Award className="size-3.5" />
          <span>Chấm điểm tự động (10 câu chuẩn)</span>
        </button>
      </div>

      {mode === 'eval' ? (
        <AssistantEvalPanel />
      ) : (
        <div className="space-y-6">
          <div className="border-line bg-surface space-y-4 rounded-2xl border p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <FlaskConical className="text-accent size-5" />
              <div>
                <h3 className="text-fg text-sm font-semibold">
                  Kiểm thử & Gỡ lỗi Truy xuất Tri thức (RAG)
                </h3>
                <p className="text-fg-muted text-xs">
                  Mô phỏng câu hỏi dưới vai trò Sinh viên hoặc Giảng viên để kiểm tra điểm khớp
                  BM25, hướng dẫn chỉ đường và câu trả lời thực tế.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label htmlFor="playground-audience" className="text-fg text-xs font-medium">
                    Góc nhìn vai trò
                  </label>
                  <select
                    id="playground-audience"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value as 'STUDENT' | 'STAFF')}
                    className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 h-10 w-full rounded-xl border px-3 text-xs outline-none focus:ring-2"
                  >
                    <option value="STUDENT">Sinh viên</option>
                    <option value="STAFF">Giảng viên / Cán bộ</option>
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="playground-path" className="text-fg text-xs font-medium">
                    Màn hình đang xem
                  </label>
                  <select
                    id="playground-path"
                    value={currentPath}
                    onChange={(e) => setCurrentPath(e.target.value)}
                    className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 h-10 w-full rounded-xl border px-3 text-xs outline-none focus:ring-2"
                  >
                    {SAMPLE_PATHS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="playground-query" className="text-fg text-xs font-medium">
                  Câu hỏi kiểm thử
                </label>
                <textarea
                  id="playground-query"
                  rows={2}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="VD: Hệ thống hỗ trợ 3 phương pháp tính điểm nào? Hoặc: Kho thành tích tối đa mấy mục?"
                  className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 w-full resize-none rounded-xl border p-2.5 text-xs outline-none focus:ring-2"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="text-fg flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={runLlm}
                    onChange={(e) => setRunLlm(e.target.checked)}
                    className="accent-accent size-4 rounded"
                  />
                  <span>Chạy kèm LLM thực tế (tốn thêm thời gian & quota)</span>
                </label>

                <Button
                  type="submit"
                  variant="drive-primary"
                  shape="pill"
                  size="pill-sm"
                  disabled={!query.trim() || playgroundMutation.isPending}
                >
                  {playgroundMutation.isPending ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Play className="size-3.5" />
                  )}
                  <span>{playgroundMutation.isPending ? 'Đang kiểm thử...' : 'Chạy kiểm thử'}</span>
                </Button>
              </div>
            </form>
          </div>

          {result && (
            <div className="space-y-4">
              {result.securityVerdict && (
                <div className="border-danger/30 bg-danger-soft text-danger rounded-2xl border p-4">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <ShieldAlert className="size-4" />
                    <span>Đã bị Security Guard chặn ({result.securityVerdict.category})</span>
                  </div>
                  <p className="mt-1.5 text-xs">{result.securityVerdict.reply}</p>
                </div>
              )}

              {result.llmReply && (
                <div className="border-line bg-surface space-y-2.5 rounded-2xl border p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="text-accent size-4" />
                      <h4 className="text-fg text-sm font-bold">Phản hồi thực tế từ LLM</h4>
                    </div>
                    <span className="bg-surface-2 text-fg-subtle rounded-full px-2.5 py-0.5 font-mono text-[11px]">
                      {result.llmReply.provider} · {result.llmReply.model} · {result.latencyMs}ms
                    </span>
                  </div>
                  <div className="border-line/60 bg-surface-2/50 rounded-xl border p-3.5">
                    <AiMarkdownContent content={result.llmReply.content} />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="border-line bg-surface space-y-3 rounded-2xl border p-5 shadow-xs lg:col-span-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BookOpen className="text-accent size-4" />
                      <h4 className="text-fg text-sm font-bold">
                        Đoạn tri thức truy xuất ({result.kbHits.length})
                      </h4>
                    </div>
                    <span className="text-fg-subtle text-xs">Thời gian: {result.latencyMs}ms</span>
                  </div>

                  {result.kbHits.length === 0 ? (
                    <p className="text-fg-muted py-4 text-xs">
                      Không khớp đoạn tài liệu nào vượt ngưỡng BM25. Bạn nên cân nhắc bổ sung tài
                      liệu vào Kho tri thức động.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {result.kbHits.map((hit, idx) => (
                        <div
                          key={`${hit.source}-${idx}`}
                          className="border-line/70 bg-surface-2/40 space-y-1.5 rounded-xl border p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-fg text-xs font-bold">{hit.heading}</p>
                            <div className="flex items-center gap-1.5">
                              <span className="bg-accent-soft text-accent rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold">
                                BM25: {hit.score}
                              </span>
                              <span className="bg-surface text-fg-subtle border-line rounded-full border px-2 py-0.5 text-[10px]">
                                {hit.source}
                              </span>
                            </div>
                          </div>
                          <p className="text-fg-muted line-clamp-4 text-xs leading-relaxed whitespace-pre-wrap">
                            {hit.excerpt}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-line bg-surface space-y-3 rounded-2xl border p-5 shadow-xs">
                  <div className="flex items-center gap-2">
                    <Compass className="text-accent size-4" />
                    <h4 className="text-fg text-sm font-bold">Điều hướng & Chỉ đường</h4>
                  </div>

                  {result.visualGuide ? (
                    <div className="border-drive-blue/30 bg-drive-blue-container/30 rounded-xl border p-3 text-xs">
                      <p className="text-drive-blue font-bold">
                        Spotlight Tour: {result.visualGuide.title}
                      </p>
                      <p className="text-fg-muted mt-1 text-[11px]">{result.visualGuide.summary}</p>
                    </div>
                  ) : (
                    <p className="text-fg-subtle text-xs">
                      Không kích hoạt thẻ chỉ đường trực tiếp.
                    </p>
                  )}

                  <div className="space-y-1.5">
                    <p className="text-fg-subtle text-[11px] font-semibold uppercase">
                      Menu khớp ({result.matchedGuides.length})
                    </p>
                    {result.matchedGuides.map((guide) => (
                      <div
                        key={guide.href}
                        className="border-line/60 bg-surface-2/50 flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs"
                      >
                        <span className="text-fg font-medium">{guide.label}</span>
                        <span className="text-fg-subtle font-mono text-[10px]">{guide.topic}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
