'use client';

import { CheckCircle2, Eye, EyeOff, Info, Mail, Server } from 'lucide-react';
import React, { useState } from 'react';

import type { SystemConfig } from '../types/system-config.types';

interface SmtpConfigCardProps {
  formState: SystemConfig;
  onChange: (field: keyof SystemConfig, value: unknown) => void;
}

export function SmtpConfigCard({ formState, onChange }: SmtpConfigCardProps) {
  const [showPassword, setShowPassword] = useState(false);

  const isCustomSmtpActive = Boolean(formState.smtpHost && formState.smtpHost.trim().length > 0);

  const displayFromName =
    formState.smtpFromName?.trim() ||
    formState.shortName?.trim() ||
    formState.systemName?.trim() ||
    'KSTN IUH';
  const displayFromEmail =
    formState.smtpFromEmail?.trim() || formState.contactEmail?.trim() || 'kstn@fit.iuh.edu.vn';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      {/* Header */}
      <div className="mb-4 flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="grid size-7 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
            <Server className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Cấu hình Máy chủ Email (SMTP)</h3>
            <p className="text-[11px] text-slate-500">
              Thiết lập máy chủ gửi mail thông báo tự động (xét tuyển, kết quả, tài khoản)
            </p>
          </div>
        </div>

        {/* Status Badge */}
        <div className="flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-[11px] font-medium sm:self-auto">
          {isCustomSmtpActive ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700">
              <CheckCircle2 className="size-3 text-emerald-600" />
              <span>Dùng SMTP tùy chỉnh</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-slate-600">
              <Info className="size-3 text-slate-500" />
              <span>Dùng SMTP mặc định (ENV)</span>
            </span>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {/* Host, Port & SSL */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Máy chủ SMTP (Host)
            </label>
            <input
              type="text"
              value={formState.smtpHost ?? ''}
              onChange={(e) => onChange('smtpHost', e.target.value)}
              placeholder="VD: smtp.gmail.com hoặc mail.fit.iuh.edu.vn"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Cổng (Port)</label>
            <input
              type="number"
              min={1}
              max={65535}
              value={formState.smtpPort ?? 587}
              onChange={(e) => onChange('smtpPort', Number(e.target.value))}
              placeholder="587"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div className="flex flex-col justify-end sm:col-span-3">
            <label className="flex h-9 cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs transition-colors hover:bg-slate-100/60">
              <span className="font-semibold text-slate-700">Bật SSL/TLS</span>
              <input
                type="checkbox"
                checked={Boolean(formState.smtpSecure)}
                onChange={(e) => onChange('smtpSecure', e.target.checked)}
                className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </label>
          </div>
        </div>

        {/* Username & Password */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Tên đăng nhập / Email gửi (User)
            </label>
            <input
              type="text"
              value={formState.smtpUser ?? ''}
              onChange={(e) => onChange('smtpUser', e.target.value)}
              placeholder="VD: kstn-notifications@iuh.edu.vn"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mật khẩu ứng dụng / SMTP Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={formState.smtpPassword ?? ''}
                onChange={(e) => onChange('smtpPassword', e.target.value)}
                placeholder="Nhập mật khẩu ứng dụng SMTP"
                className="w-full rounded-xl border border-slate-200 py-2 pr-10 pl-3 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* From Name & From Email */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Tên người gửi hiển thị (From Name)
            </label>
            <input
              type="text"
              value={formState.smtpFromName ?? ''}
              onChange={(e) => onChange('smtpFromName', e.target.value)}
              placeholder="VD: Hội đồng Kỹ sư Tài năng IUH"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Email người gửi (From Email)
            </label>
            <input
              type="email"
              value={formState.smtpFromEmail ?? ''}
              onChange={(e) => onChange('smtpFromEmail', e.target.value)}
              placeholder="VD: kstn@fit.iuh.edu.vn"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>
        </div>

        {/* Live Preview of Outgoing Header */}
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
          <div className="flex items-center gap-2 text-xs text-slate-700">
            <Mail className="size-3.5 shrink-0 text-blue-600" />
            <span className="font-semibold text-slate-800">Xem trước người gửi:</span>
            <span className="truncate font-mono text-[11px] text-slate-600">
              &quot;{displayFromName}&quot; &lt;{displayFromEmail}&gt;
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Khi để trống Host, hệ thống sẽ tự động dùng máy chủ mặc định cấu hình qua biến môi
            trường{' '}
            <code className="rounded bg-slate-200/60 px-1 py-0.5 font-mono text-[10px]">
              SMTP_URL
            </code>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
