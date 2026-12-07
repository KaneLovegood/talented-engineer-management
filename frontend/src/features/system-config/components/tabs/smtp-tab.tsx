'use client';

import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Eye, EyeOff, Loader2, Mail, Send, Server, XCircle } from 'lucide-react';
import React, { useState } from 'react';

import { Switch } from '@/components/ui/switch';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification as toast } from '@/lib/notification';

import { testSmtpConnection } from '../../api/system-config.api';
import type { SystemConfig } from '../../types/system-config.types';

interface SmtpTabProps {
  formState: SystemConfig;
  onChange: (field: keyof SystemConfig, value: unknown) => void;
  onPasswordDraftChange: (value: string) => void;
  passwordDraft: string;
}

export function SmtpTab({
  formState,
  onChange,
  onPasswordDraftChange,
  passwordDraft,
}: SmtpTabProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [testResult, setTestResult] = useState<{ message: string; success: boolean } | null>(null);

  const testMutation = useMutation({
    mutationFn: (email: string) =>
      testSmtpConnection({
        toEmail: email || undefined,
        smtpHost: formState.smtpHost?.trim(),
        smtpPort: formState.smtpPort,
        smtpSecure: Boolean(formState.smtpSecure),
        smtpUser: formState.smtpUser?.trim(),
        ...(passwordDraft.trim() ? { smtpPassword: passwordDraft.trim() } : {}),
        smtpFromEmail: formState.smtpFromEmail?.trim(),
        smtpFromName: formState.smtpFromName?.trim(),
      }),
    onSuccess: (data) => {
      setTestResult(data);
      toast.success(data.message || 'Kết nối máy chủ SMTP thành công');
    },
    onError: (err: unknown) => {
      const msg =
        getApiErrorMessage(err) ||
        'Kết nối máy chủ SMTP thất bại. Vui lòng kiểm tra lại Host, Port hoặc Mật khẩu ứng dụng.';
      setTestResult({ message: msg, success: false });
      toast.error(msg);
    },
  });

  const handleTestSmtp = () => {
    if (!formState.smtpHost?.trim()) {
      toast.warning('Vui lòng nhập địa chỉ máy chủ SMTP (Host) trước khi thử nghiệm');
      return;
    }
    const targetEmail = testEmail.trim();
    if (targetEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      toast.warning('Địa chỉ email nhận thử không hợp lệ');
      return;
    }
    setTestResult(null);
    testMutation.mutate(targetEmail);
  };

  return (
    <div className="space-y-6">
      {/* 1. SMTP Server Details */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="grid size-9 place-items-center rounded-xl bg-blue-50 text-blue-600 ring-4 ring-blue-50/50">
            <Server className="size-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Máy chủ gửi Email</h3>
            <p className="text-xs text-slate-500">
              Cấu hình dịch vụ gửi email thông báo kết quả xét tuyển, cấp tài khoản và thông báo bổ
              sung minh chứng
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Địa chỉ máy chủ SMTP (Host) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={formState.smtpHost ?? ''}
              onChange={(e) => onChange('smtpHost', e.target.value)}
              placeholder="VD: smtp.gmail.com hoặc smtp.office365.com"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Cổng kết nối (Port) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              value={formState.smtpPort ?? 587}
              onChange={(e) => onChange('smtpPort', parseInt(e.target.value, 10) || 587)}
              placeholder="587 hoặc 465"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Tài khoản / Email xác thực
            </label>
            <input
              type="text"
              value={formState.smtpUser ?? ''}
              onChange={(e) => onChange('smtpUser', e.target.value)}
              placeholder="kstn.fit@iuh.edu.vn"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Mật khẩu ứng dụng (App Password)
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={passwordDraft}
                onChange={(e) => onPasswordDraftChange(e.target.value)}
                placeholder={
                  formState.smtpPasswordConfigured
                    ? 'Đã cấu hình — nhập để thay đổi'
                    : 'Chưa cấu hình'
                }
                autoComplete="new-password"
                aria-describedby="smtp-password-help"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-9 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            <p id="smtp-password-help" className="mt-1.5 text-xs text-slate-600">
              {formState.smtpPasswordConfigured
                ? 'Mật khẩu hiện tại được bảo vệ và không hiển thị. Để trống nếu không muốn thay đổi.'
                : 'Nhập mật khẩu ứng dụng; giá trị này không được trả về trình duyệt sau khi lưu.'}
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Email người gửi (From Email)
            </label>
            <input
              type="email"
              value={formState.smtpFromEmail ?? ''}
              onChange={(e) => onChange('smtpFromEmail', e.target.value)}
              placeholder="no-reply@fit.iuh.edu.vn"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Tên hiển thị người gửi (From Name)
            </label>
            <input
              type="text"
              value={formState.smtpFromName ?? ''}
              onChange={(e) => onChange('smtpFromName', e.target.value)}
              placeholder="Hệ thống Quản lý KSTN - IUH"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3 pt-2 sm:col-span-3">
            <Switch
              checked={Boolean(formState.smtpSecure)}
              onCheckedChange={(checked) => onChange('smtpSecure', checked)}
              aria-label="Sử dụng giao thức mã hóa bảo mật SSL/TLS"
            />
            <span className="text-xs font-medium text-slate-700">
              Sử dụng giao thức mã hóa bảo mật SSL/TLS (Thường dùng cho cổng 465)
            </span>
          </div>
        </div>
      </div>

      {/* 2. SMTP Connection Test Tool */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-3">
          <div className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600 ring-4 ring-emerald-50/50">
            <Mail className="size-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Kiểm tra kết nối & Gửi email thử</h3>
            <p className="text-xs text-slate-500">
              Gửi một bức thư mẫu để xác thực máy chủ và tài khoản SMTP có hoạt động thực tế không
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleTestSmtp();
                  }
                }}
                placeholder="Nhập email nhận thử (VD: your-email@gmail.com hoặc để trống để kiểm tra kết nối)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleTestSmtp}
              disabled={testMutation.isPending}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50"
            >
              {testMutation.isPending ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Đang kết nối máy chủ...</span>
                </>
              ) : (
                <>
                  <Send className="size-3.5" />
                  <span>Kiểm tra kết nối</span>
                </>
              )}
            </button>
          </div>

          {testResult && (
            <div
              className={`flex items-start gap-2.5 rounded-xl p-3.5 text-xs font-medium ${
                testResult.success
                  ? 'border border-emerald-200 bg-emerald-50/80 text-emerald-800'
                  : 'border border-rose-200 bg-rose-50/80 text-rose-800'
              }`}
            >
              {testResult.success ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
              )}
              <div className="flex-1">
                <p className="font-semibold">{testResult.success ? 'Thành công' : 'Thất bại'}</p>
                <p className="mt-0.5 leading-relaxed">{testResult.message}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
