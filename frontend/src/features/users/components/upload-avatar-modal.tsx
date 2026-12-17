'use client';

import { AlertCircle, Camera, Loader2, Upload, UploadCloud, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { IconTile } from '@/components/ui/drive-surface';
import { uploadAvatar } from '@/features/auth/api/auth.api';
import { getApiErrorMessage } from '@/lib/api-error';
import { getAvatarBgClass, getAvatarInitial } from '@/lib/avatar-colors';
import { notification } from '@/lib/notification';
import { cn } from '@/lib/utils';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

interface UploadAvatarModalProps {
  currentAvatarSrc?: string | null;
  hasCustomImage: boolean;
  onClose: () => void;
  onSuccess: (newUrl: string) => void;
  userName: string;
}

export function UploadAvatarModal({
  currentAvatarSrc,
  hasCustomImage,
  onClose,
  onSuccess,
  userName,
}: UploadAvatarModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const initialLetter = getAvatarInitial(userName);
  const avatarBgClass = getAvatarBgClass(userName);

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

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileSelect = (file: File) => {
    setErrorMessage(null);

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setErrorMessage(
        'Định dạng hình ảnh không hợp lệ. Vui lòng chọn tệp JPG, PNG, WEBP hoặc GIF.',
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMessage('Dung lượng tệp vượt quá 5MB. Vui lòng chọn ảnh nhỏ hơn.');
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(objectUrl);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMessage('Vui lòng chọn hình ảnh trước khi lưu.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await uploadAvatar(selectedFile);
      notification.success(response.message || 'Cập nhật ảnh đại diện thành công!');
      onSuccess(response.avatarUrl);
      onClose();
    } catch (error) {
      const message = getApiErrorMessage(error, {
        fallback: 'Không thể cập nhật ảnh đại diện. Vui lòng thử lại sau.',
      });
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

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
      aria-labelledby="upload-avatar-title"
    >
      <div className="animate-in zoom-in-95 border-line bg-surface relative w-full max-w-md rounded-2xl border p-6 shadow-xl transition-all duration-200 sm:rounded-3xl sm:p-7">
        <div className="border-line/70 flex items-start justify-between border-b pb-4">
          <div className="flex items-center gap-3">
            <IconTile className="size-10 rounded-xl">
              <Camera className="size-5" />
            </IconTile>
            <div>
              <h2 id="upload-avatar-title" className="text-fg text-base font-bold">
                Cập nhật ảnh đại diện
              </h2>
              <p className="text-fg-muted text-xs">Hỗ trợ PNG, JPG, WEBP hoặc GIF (tối đa 5MB)</p>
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

        {errorMessage && (
          <DismissibleNotice
            role="alert"
            className="border-danger/30 bg-danger-soft text-danger mt-4 flex items-start gap-2.5 rounded-xl border p-3 text-xs"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span className="leading-relaxed">{errorMessage}</span>
          </DismissibleNotice>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={handleInputChange}
          />

          {previewUrl && selectedFile ? (
            <div className="flex flex-col items-center gap-4 py-2">
              <div className="relative size-36 overflow-hidden rounded-full shadow-md">
                <img src={previewUrl} alt="Ảnh xem trước" className="size-full object-cover" />
              </div>
              <div className="text-center">
                <p className="text-fg max-w-[280px] truncate text-xs font-semibold">
                  {selectedFile.name}
                </p>
                <p className="text-fg-muted text-[11px]">{formatFileSize(selectedFile.size)}</p>
              </div>
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                className="gap-1.5"
              >
                <Upload className="size-3.5" />
                Chọn ảnh khác
              </Button>
            </div>
          ) : (
            <div
              role="button"
              tabIndex={0}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={cn(
                'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-7 text-center transition-colors',
                isDragging
                  ? 'border-accent bg-accent-soft/40'
                  : 'border-line bg-surface-2/70 hover:border-line-strong hover:bg-surface-2',
              )}
            >
              <div className="relative mb-3 size-20 overflow-hidden rounded-full shadow-2xs">
                {hasCustomImage && currentAvatarSrc ? (
                  <img
                    src={currentAvatarSrc}
                    alt="Ảnh hiện tại"
                    className="size-full object-cover opacity-80"
                  />
                ) : (
                  <div
                    className={cn(
                      'flex size-full items-center justify-center text-3xl font-bold text-white select-none',
                      avatarBgClass,
                    )}
                  >
                    {initialLetter}
                  </div>
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <UploadCloud className="size-6 text-white" />
                </div>
              </div>
              <p className="text-fg text-xs font-semibold">
                Kéo thả hình ảnh vào đây, hoặc{' '}
                <span className="text-accent underline">chọn từ thiết bị</span>
              </p>
              <p className="text-fg-subtle mt-1 text-[11px]">PNG, JPG, WEBP, GIF tối đa 5MB</p>
            </div>
          )}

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
              disabled={isLoading || !selectedFile}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  Đang lưu...
                </>
              ) : (
                <>
                  <Upload className="mr-1.5 size-3.5" />
                  Lưu ảnh đại diện
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
