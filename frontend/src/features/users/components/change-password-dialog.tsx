'use client';

import { AlertCircle, Check, Eye, EyeOff, KeyRound, Loader2, Lock, X } from 'lucide-react';
import React, { useEffect, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { changePassword } from '@/features/auth/api/auth.api';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

export interface ChangePasswordDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

function ChangePasswordModalContent({ onClose }: { onClose: () => void }) {
  const currentPasswordId = useId();
  const newPasswordId = useId();
  const confirmPasswordId = useId();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Handle ESC key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isLoading, onClose]);

  // Lock body scroll when dialog is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!currentPassword) {
      setErrorMessage('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }

    if (!newPassword) {
      setErrorMessage('Vui lòng nhập mật khẩu mới.');
      return;
    }

    if (newPassword.length < 8) {
      setErrorMessage('Mật khẩu mới phải có ít nhất 8 ký tự.');
      return;
    }

    if (newPassword === currentPassword) {
      setErrorMessage('Mật khẩu mới không được trùng với mật khẩu hiện tại.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Mật khẩu xác nhận không khớp với mật khẩu mới.');
      return;
    }

    setIsLoading(true);

    try {
      const response = await changePassword({
        confirmPassword,
        currentPassword,
        newPassword,
      });

      notification.success(response.message || 'Đổi mật khẩu thành công!');
      onClose();
    } catch (error) {
      const message = getApiErrorMessage(error, {
        fallback: 'Không thể đổi mật khẩu. Vui lòng kiểm tra lại thông tin.',
      });
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  const isMinLength = newPassword.length >= 8;
  const isDifferentFromCurrent =
    newPassword.length > 0 && currentPassword.length > 0 && newPassword !== currentPassword;
  const isMatching = confirmPassword.length > 0 && newPassword === confirmPassword;

  return (
    <div
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
    >
      <div className="animate-in zoom-in-95 relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl transition-all duration-200 sm:p-7">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="bg-accent-soft text-accent ring-accent/20 flex size-10 items-center justify-center rounded-xl ring-1">
              <KeyRound className="size-5" />
            </div>
            <div>
              <h2 id="change-password-title" className="text-base font-bold text-slate-900">
                Đổi mật khẩu
              </h2>
              <p className="text-xs text-slate-500">
                Cập nhật mật khẩu để bảo vệ tài khoản của bạn.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Error message */}
        {errorMessage && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-600" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Mật khẩu hiện tại */}
          <div>
            <label
              htmlFor={currentPasswordId}
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Mật khẩu hiện tại <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id={currentPasswordId}
                type={showCurrentPassword ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Nhập mật khẩu hiện tại"
                autoComplete="current-password"
                disabled={isLoading}
                className="focus:border-accent focus:ring-accent h-10 w-full rounded-lg border border-slate-300 pr-10 pl-3 text-sm text-slate-800 placeholder:text-slate-400 focus:ring-1 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword((prev) => !prev)}
                disabled={isLoading}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                aria-label={showCurrentPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showCurrentPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {/* Mật khẩu mới */}
          <div>
            <label
              htmlFor={newPasswordId}
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Mật khẩu mới <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id={newPasswordId}
                type={showNewPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự"
                autoComplete="new-password"
                disabled={isLoading}
                className="focus:border-accent focus:ring-accent h-10 w-full rounded-lg border border-slate-300 pr-10 pl-3 text-sm text-slate-800 placeholder:text-slate-400 focus:ring-1 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                disabled={isLoading}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                aria-label={showNewPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showNewPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {/* Xác nhận mật khẩu mới */}
          <div>
            <label
              htmlFor={confirmPasswordId}
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Xác nhận mật khẩu mới <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id={confirmPasswordId}
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                autoComplete="new-password"
                disabled={isLoading}
                className="focus:border-accent focus:ring-accent h-10 w-full rounded-lg border border-slate-300 pr-10 pl-3 text-sm text-slate-800 placeholder:text-slate-400 focus:ring-1 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                disabled={isLoading}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                aria-label={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {/* Requirement hints */}
          <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-[11px] text-slate-600">
            <div className="flex items-center gap-1.5">
              <Check
                className={`size-3.5 ${isMinLength ? 'text-emerald-600' : 'text-slate-400'}`}
              />
              <span className={isMinLength ? 'font-medium text-emerald-700' : ''}>
                Tối thiểu 8 ký tự
              </span>
            </div>
            {currentPassword.length > 0 && newPassword.length > 0 && (
              <div className="flex items-center gap-1.5">
                <Check
                  className={`size-3.5 ${isDifferentFromCurrent ? 'text-emerald-600' : 'text-slate-400'}`}
                />
                <span className={isDifferentFromCurrent ? 'font-medium text-emerald-700' : ''}>
                  Khác mật khẩu hiện tại
                </span>
              </div>
            )}
            {confirmPassword.length > 0 && (
              <div className="flex items-center gap-1.5">
                <Check
                  className={`size-3.5 ${isMatching ? 'text-emerald-600' : 'text-slate-400'}`}
                />
                <span className={isMatching ? 'font-medium text-emerald-700' : ''}>
                  Mật khẩu xác nhận trùng khớp
                </span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
              className="text-xs"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isLoading || !currentPassword || !newPassword || !confirmPassword}
              className="bg-accent hover:bg-accent-strong text-xs font-semibold text-white"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  Đang cập nhật...
                </>
              ) : (
                <>
                  <Lock className="mr-1.5 size-3.5" />
                  Lưu mật khẩu mới
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ChangePasswordDialog({ isOpen, onClose }: ChangePasswordDialogProps) {
  if (!isOpen) {
    return null;
  }

  return <ChangePasswordModalContent onClose={onClose} />;
}
