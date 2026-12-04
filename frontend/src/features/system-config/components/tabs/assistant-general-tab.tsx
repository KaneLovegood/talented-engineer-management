'use client';

import { Bot, MessageSquare, Sliders, Sparkles } from 'lucide-react';
import React from 'react';

import type { AssistantConfig } from '../../types/system-config.types';

interface AssistantGeneralTabProps {
  config: AssistantConfig;
  onChange: (patch: Partial<AssistantConfig>) => void;
}

export function AssistantGeneralTab({ config, onChange }: AssistantGeneralTabProps) {
  return (
    <div className="space-y-6">
      {/* Enable/Disable Card */}
      <div className="border-line bg-surface rounded-2xl border p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Bot className="text-accent size-5" />
              <h3 className="text-fg text-sm font-semibold">Trạng thái hoạt động của Trợ lý ảo</h3>
            </div>
            <p className="text-fg-muted text-xs">
              Khi bật, biểu tượng Trợ lý ảo sẽ xuất hiện trên thanh điều hướng để sinh viên và giảng
              viên sử dụng.
            </p>
          </div>
          <label className="relative inline-flex cursor-pointer items-center">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => onChange({ enabled: e.target.checked })}
              className="peer sr-only"
            />
            <div className="peer bg-surface-3 peer-checked:bg-accent peer-focus:ring-accent/30 h-6 w-11 rounded-full peer-focus:ring-2 peer-focus:outline-none after:absolute after:top-[2px] after:left-[2px] after:size-5 after:rounded-full after:border after:border-gray-300 after:bg-white after:transition-all after:content-[''] peer-checked:after:translate-x-full peer-checked:after:border-white" />
          </label>
        </div>
      </div>

      {/* Identity Card */}
      <div className="border-line bg-surface space-y-4 rounded-2xl border p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Sparkles className="text-accent size-4.5" />
          <h3 className="text-fg text-sm font-semibold">Định danh & Lời chào khởi tạo</h3>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="assistant-name"
              className="text-fg flex items-center gap-1 text-xs font-medium"
            >
              Tên đại diện Trợ lý ảo
            </label>
            <input
              id="assistant-name"
              type="text"
              value={config.assistantName || ''}
              onChange={(e) => onChange({ assistantName: e.target.value })}
              placeholder="VD: Trợ lý ảo KSTN IUH"
              className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 h-9.5 w-full rounded-xl border px-3 text-xs outline-none focus:ring-2"
            />
            <p className="text-fg-subtle text-[11px]">
              Tên hiển thị trên tiêu đề cửa sổ chat và phần tự giới thiệu.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="welcome-greeting"
              className="text-fg flex items-center gap-1 text-xs font-medium"
            >
              <MessageSquare className="text-fg-subtle size-3.5" />
              Lời chào mặc định khi mở khung chat
            </label>
            <textarea
              id="welcome-greeting"
              rows={2}
              value={config.welcomeGreeting || ''}
              onChange={(e) => onChange({ welcomeGreeting: e.target.value })}
              placeholder="Nhập lời chào thân thiện đến người dùng..."
              className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 w-full resize-none rounded-xl border p-2.5 text-xs outline-none focus:ring-2"
            />
          </div>
        </div>
      </div>

      {/* Behavioral System Instructions Card */}
      <div className="border-line bg-surface space-y-4 rounded-2xl border p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Sliders className="text-accent size-4.5" />
          <h3 className="text-fg text-sm font-semibold">
            Chỉ đạo nghiệp vụ & Văn phong huấn luyện
          </h3>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="system-instructions" className="text-fg text-xs font-medium">
            Hướng dẫn hành vi bổ sung (Prompt Huấn luyện)
          </label>
          <textarea
            id="system-instructions"
            rows={4}
            value={config.systemInstructions || ''}
            onChange={(e) => onChange({ systemInstructions: e.target.value })}
            placeholder="VD: Trả lời bằng tiếng Việt thân thiện, rõ ràng. Khi sinh viên hỏi về nộp hồ sơ, nhắc nhở nộp trước hạn chót. Không đưa thông tin ngoài quy định KSTN..."
            className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 w-full resize-none rounded-xl border p-2.5 font-mono text-xs leading-relaxed outline-none focus:ring-2"
          />
          <p className="text-fg-subtle text-[11px]">
            Chỉ đạo này sẽ được kết hợp trực tiếp vào hệ thống gợi ý để định hình phong cách phản
            hồi của Trợ lý ảo.
          </p>
        </div>

        <div className="border-line/60 bg-surface-2/60 flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-fg text-xs font-medium">Nhiệt độ sáng tạo (Temperature)</p>
            <p className="text-fg-subtle text-[11px]">
              0.1 - 0.3: Trả lời chính xác, bám sát tài liệu và quy định (Khuyến nghị).
            </p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={config.temperature ?? 0.25}
              onChange={(e) => onChange({ temperature: Number.parseFloat(e.target.value) })}
              className="accent-accent h-1.5 w-32 cursor-pointer rounded-lg bg-slate-300 dark:bg-slate-700"
            />
            <span className="border-line bg-surface text-fg min-w-10 rounded-lg border px-2 py-0.5 text-center font-mono text-xs font-bold">
              {config.temperature ?? 0.25}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="assistant-model-override" className="text-fg text-xs font-medium">
            Ghi đè tên Model ưu tiên (Tùy chọn)
          </label>
          <input
            id="assistant-model-override"
            type="text"
            value={config.modelOverride || ''}
            onChange={(e) => onChange({ modelOverride: e.target.value })}
            placeholder="Để trống để dùng mặc định (VD: gemini-2.5-flash, llama-3.3-70b-versatile, qwen2.5:7b)"
            className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 h-9.5 w-full rounded-xl border px-3 font-mono text-xs outline-none focus:ring-2"
          />
          <p className="text-fg-subtle text-[11px]">
            Hệ thống tự động chỉ áp dụng tên model cho đúng nhà cung cấp tương thích để không làm
            lỗi cơ chế dự phòng đa Provider.
          </p>
        </div>
      </div>
    </div>
  );
}
