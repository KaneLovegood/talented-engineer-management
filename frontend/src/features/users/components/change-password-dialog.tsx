'use client';

import { AlertCircle, Check, Eye, EyeOff, KeyRound, Loader2, Lock, X } from 'lucide-react';
import React, { useEffect, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { IconTile } from '@/components/ui/drive-surface';
import { Input } from '@/components/ui/input';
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

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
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
      <div className="animate-in zoom-in-95 border-line bg-surface relative w-full max-w-md rounded-2xl border p-6 shadow-xl transition-all duration-200 sm:rounded-3xl sm:p-7">
        {/* Header */}
        <div className="border-line/70 flex items-start justify-between border-b pb-4">
          <div className="flex items-center gap-3">
            <IconTile className="size-10 rounded-xl">
              <KeyRound className="size-5" />
            </IconTile>
            <div>
              <h2 id="change-password-title" className="text-fg text-base font-bold">
                Đổi mật khẩu
              </h2>
              <p className="text-fg-muted text-xs">
                Cập nhật mật khẩu để bảo vệ tài khoản của bạn.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg rounded-full p-1.5 transition disabled:opacity-50"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Error message */}
        {errorMessage && (
          <DismissibleNotice
            role="alert"
            className="border-danger/30 bg-danger-soft text-danger mt-4 flex items-start gap-2.5 rounded-xl border p-3 text-xs"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span className="leading-relaxed">{errorMessage}</span>
          </DismissibleNotice>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Mật khẩu hiện tại */}
          <div>
            <label
              htmlFor={currentPasswordId}
              className="text-fg mb-1.5 block text-xs font-semibold"
            >
              Mật khẩu hiện tại <span className="text-danger">*</span>
            </label>
            <div className="relative">
              <Input
                id={currentPasswordId}
                type={showCurrentPassword ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Nhập mật khẩu hiện tại"
                autoComplete="current-password"
                disabled={isLoading}
                className="rounded-xl pr-10"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword((prev) => !prev)}
                disabled={isLoading}
                className="text-fg-subtle hover:text-fg absolute top-1/2 right-3 -translate-y-1/2 focus:outline-none"
                aria-label={showCurrentPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showCurrentPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {/* Mật khẩu mới */}
          <div>
            <label htmlFor={newPasswordId} className="text-fg mb-1.5 block text-xs font-semibold">
              Mật khẩu mới <span className="text-danger">*</span>
            </label>
            <div className="relative">
              <Input
                id={newPasswordId}
                type={showNewPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự"
                autoComplete="new-password"
                disabled={isLoading}
                className="rounded-xl pr-10"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                disabled={isLoading}
                className="text-fg-subtle hover:text-fg absolute top-1/2 right-3 -translate-y-1/2 focus:outline-none"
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
              className="text-fg mb-1.5 block text-xs font-semibold"
            >
              Xác nhận mật khẩu mới <span className="text-danger">*</span>
            </label>
            <div className="relative">
              <Input
                id={confirmPasswordId}
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                autoComplete="new-password"
                disabled={isLoading}
                className="rounded-xl pr-10"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                disabled={isLoading}
                className="text-fg-subtle hover:text-fg absolute top-1/2 right-3 -translate-y-1/2 focus:outline-none"
                aria-label={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {/* Requirement hints */}
          <div className="border-line/60 bg-surface-2 text-fg-muted space-y-1 rounded-xl border p-3 text-xs">
            <div className="flex items-center gap-1.5">
              <Check
                className={`size-3.5 ${isMinLength ? 'text-emerald-600 dark:text-emerald-400' : 'text-fg-subtle'}`}
              />
              <span
                className={isMinLength ? 'font-medium text-emerald-700 dark:text-emerald-300' : ''}
              >
                Tối thiểu 8 ký tự
              </span>
            </div>
            {currentPassword.length > 0 && newPassword.length > 0 && (
              <div className="flex items-center gap-1.5">
                <Check
                  className={`size-3.5 ${isDifferentFromCurrent ? 'text-emerald-600 dark:text-emerald-400' : 'text-fg-subtle'}`}
                />
                <span
                  className={
                    isDifferentFromCurrent
                      ? 'font-medium text-emerald-700 dark:text-emerald-300'
                      : ''
                  }
                >
                  Khác mật khẩu hiện tại
                </span>
              </div>
            )}
            {confirmPassword.length > 0 && (
              <div className="flex items-center gap-1.5">
                <Check
                  className={`size-3.5 ${isMatching ? 'text-emerald-600 dark:text-emerald-400' : 'text-fg-subtle'}`}
                />
                <span
                  className={isMatching ? 'font-medium text-emerald-700 dark:text-emerald-300' : ''}
                >
                  Mật khẩu xác nhận trùng khớp
                </span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="border-line/70 flex items-center justify-end gap-2.5 border-t pt-4">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={onClose}
              disabled={isLoading}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="drive-primary"
              shape="pill"
              size="pill-sm"
              disabled={isLoading || !currentPassword || !newPassword || !confirmPassword}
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
