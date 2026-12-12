'use client';

import { Moon, Sun, X } from 'lucide-react';
import React, { useState } from 'react';

import type { SystemConfig } from '../../types/system-config.types';

interface BrowserTabPreviewProps {
  formState: SystemConfig;
}

export function BrowserTabPreview({ formState }: BrowserTabPreviewProps) {
  const [previewPage, setPreviewPage] = useState<'login' | 'system'>('login');
  const [isDarkMode, setIsDarkMode] = useState(true);

  const activeFavicon = formState.faviconUrl?.trim() || '/favicon.ico';

  const tabTitle =
    previewPage === 'login'
      ? formState.metaTitle || formState.systemName || 'Hệ thống Quản lý KSTN - IUH'
      : formState.metaTitle || formState.systemName || 'Hệ thống Quản lý KSTN - IUH';

  return (
    <div className="pt-2">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
          Xem trước tab trình duyệt thực tế
        </span>
        <div className="flex items-center gap-2">
          {/* Page toggle */}
          <div className="flex items-center rounded-lg bg-slate-100 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setPreviewPage('login')}
              className={`rounded-md px-2 py-0.5 font-medium transition ${
                previewPage === 'login'
                  ? 'bg-white text-blue-600 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Tab Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => setPreviewPage('system')}
              className={`rounded-md px-2 py-0.5 font-medium transition ${
                previewPage === 'system'
                  ? 'bg-white text-blue-600 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Tab Hệ thống
            </button>
          </div>

          {/* Dark / Light toggle */}
          <button
            type="button"
            onClick={() => setIsDarkMode((prev) => !prev)}
            aria-label={
              isDarkMode
                ? 'Chế độ tối, nhấp để xem chế độ sáng'
                : 'Chế độ sáng, nhấp để xem chế độ tối'
            }
            title={
              isDarkMode
                ? 'Chế độ tối • Nhấp để xem chế độ sáng'
                : 'Chế độ sáng • Nhấp để xem chế độ tối'
            }
            className="flex size-6 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            {isDarkMode ? (
              <Moon className="size-3" aria-hidden="true" />
            ) : (
              <Sun className="size-3" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Realistic Browser Window Bar */}
      <div
        className={`overflow-hidden rounded-xl border transition-colors ${
          isDarkMode
            ? 'border-slate-800 bg-[#0f172a] text-slate-200'
            : 'border-slate-300 bg-[#e2e8f0] text-slate-800'
        }`}
      >
        {/* Browser Top Chrome */}
        <div className="flex items-center gap-2 px-3 pt-2.5 pb-0">
          {/* Traffic lights / Window controls */}
          <div className="flex items-center gap-1.5 pr-2">
            <span className="size-2.5 rounded-full bg-[#ff5f56]" />
            <span className="size-2.5 rounded-full bg-[#ffbd2e]" />
            <span className="size-2.5 rounded-full bg-[#27c93f]" />
          </div>

          {/* Active Tab */}
          <div
            className={`flex max-w-[260px] min-w-0 items-center gap-2 rounded-t-lg px-3 py-1.5 text-xs font-medium shadow-2xs transition-colors ${
              isDarkMode
                ? 'bg-[#1e293b] text-slate-100 ring-1 ring-white/10'
                : 'bg-white text-slate-800 ring-1 ring-black/5'
            }`}
          >
            {/* Favicon */}
            <div className="flex size-4 shrink-0 items-center justify-center overflow-hidden">
              <img
                src={activeFavicon}
                alt="Favicon"
                className="size-4 object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </div>

            {/* Tab Title */}
            <span className="truncate text-[12px] leading-tight select-none">{tabTitle}</span>

            {/* Tab Close Button */}
            <span
              className={`ml-auto flex size-3.5 shrink-0 items-center justify-center rounded-full transition-colors ${
                isDarkMode
                  ? 'text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                  : 'text-slate-400 hover:bg-slate-200 hover:text-slate-700'
              }`}
            >
              <X className="size-2.5" />
            </span>
          </div>

          {/* Inactive New Tab Button */}
          <span
            className={`cursor-default text-sm ${isDarkMode ? 'text-slate-600' : 'text-slate-400'}`}
          >
            +
          </span>
        </div>
      </div>
    </div>
  );
}
