'use client';

import { CheckCircle2, Eye, EyeOff, Info, Mail, RotateCcw, Server, Sparkles } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { notification as toast } from '@/lib/notification';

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
    formState.smtpFromEmail?.trim() || formState.contactEmail?.trim() || 'kstn.fit@iuh.edu.vn';

  const applyIuhTemplate = () => {
    onChange('smtpHost', 'smtp.office365.com');
    onChange('smtpPort', 587);
    onChange('smtpSecure', false);
    onChange('smtpUser', 'kstn.fit@iuh.edu.vn');
    onChange('smtpFromName', 'Hội đồng Tuyển sinh KSTN IUH');
    onChange('smtpFromEmail', 'kstn.fit@iuh.edu.vn');
    toast.success('Đã điền thông số mẫu Office 365 (IUH)');
  };

  const applyGmailTemplate = () => {
    onChange('smtpHost', 'smtp.gmail.com');
    onChange('smtpPort', 587);
    onChange('smtpSecure', false);
    onChange('smtpUser', 'kstn.fit@iuh.edu.vn');
    onChange('smtpFromName', 'Chương trình KSTN IUH');
    onChange('smtpFromEmail', 'kstn.fit@iuh.edu.vn');
    toast.success('Đã điền thông số mẫu Gmail');
  };

  const clearToDefault = () => {
    onChange('smtpHost', '');
    onChange('smtpPort', 587);
    onChange('smtpSecure', false);
    onChange('smtpUser', '');
    onChange('smtpPassword', '');
    onChange('smtpFromName', '');
    onChange('smtpFromEmail', '');
    toast.info('Đã xóa thông tin tùy chỉnh, hệ thống sẽ dùng SMTP mặc định của máy chủ');
  };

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
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {isCustomSmtpActive ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              <CheckCircle2 className="size-3 text-emerald-600" />
              <span>Dùng SMTP tùy chỉnh</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
              <Info className="size-3 text-blue-500" />
              <span>Dùng SMTP mặc định (Office 365)</span>
            </span>
          )}
        </div>
      </div>

      {/* Quick Template Fill Buttons */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
        <span className="flex items-center gap-1 text-[11px] font-medium text-slate-600">
          <Sparkles className="size-3 text-amber-500" />
          <span>Điền nhanh thông số mẫu:</span>
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={applyIuhTemplate}
          className="h-6.5 rounded-lg border-slate-300 bg-white px-2 text-[11px] hover:bg-slate-50"
        >
          Office 365 (IUH)
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={applyGmailTemplate}
          className="h-6.5 rounded-lg border-slate-300 bg-white px-2 text-[11px] hover:bg-slate-50"
        >
          Google Gmail
        </Button>
        {isCustomSmtpActive && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={clearToDefault}
            className="h-6.5 text-[11px] text-slate-500 hover:text-slate-800"
          >
            <RotateCcw className="mr-1 size-3" />
            <span>Xóa về mặc định</span>
          </Button>
        )}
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
              placeholder="VD: smtp.office365.com hoặc smtp.gmail.com"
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
              placeholder="VD: kstn.fit@iuh.edu.vn"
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
              placeholder="VD: kstn.fit@iuh.edu.vn"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>
        </div>

        {/* Live Preview of Outgoing Header */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-700">
            <Mail className="size-3.5 shrink-0 text-blue-600" />
            <span className="font-semibold text-slate-800">Xem trước người gửi:</span>
            <span className="truncate font-mono text-[11px] text-slate-600">
              &quot;{displayFromName}&quot; &lt;{displayFromEmail}&gt;
            </span>
          </div>

          <div className="mt-2.5 space-y-1 border-t border-slate-200/60 pt-2 text-[11px] text-slate-500">
            <p>
              • <strong>Khi để trống Host:</strong> Hệ thống tự động gửi mail bằng cấu hình mặc định
              của máy chủ:{' '}
              <code className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[10px] text-slate-800">
                smtp.office365.com (Cổng: 587, User: kstn.fit@iuh.edu.vn)
              </code>
              .
            </p>
            <p>
              • <strong>Khi bạn tự nhập Host:</strong> Hệ thống sẽ lưu vào cơ sở dữ liệu và ưu tiên
              sử dụng máy chủ SMTP tùy chỉnh của bạn để gửi mọi thông báo.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
