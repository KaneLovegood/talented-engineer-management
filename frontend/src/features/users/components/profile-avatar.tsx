'use client';

import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Eye,
  Loader2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { uploadAvatar } from '@/features/auth/api/auth.api';
import type { AuthUser } from '@/features/auth/types/auth.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

export interface ProfileAvatarProps {
  user: AuthUser;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

function ViewAvatarModal({
  avatarSrc,
  userName,
  onClose,
  onOpenUpload,
}: {
  avatarSrc: string;
  userName: string;
  onClose: () => void;
  onOpenUpload: () => void;
}) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  return (
    <div
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-avatar-title"
    >
      <div className="animate-in zoom-in-95 relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl transition-all duration-200 sm:p-7">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 id="view-avatar-title" className="text-base font-bold text-slate-900">
              Ảnh đại diện
            </h2>
            <p className="text-xs text-slate-500">{userName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="my-6 flex justify-center">
          <div className="relative size-56 overflow-hidden rounded-full border-4 border-slate-100 bg-slate-50 shadow-md sm:size-64">
            <img src={avatarSrc} alt={userName} className="size-full object-cover" />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs">
            Đóng
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onClose();
              onOpenUpload();
            }}
            className="bg-accent hover:bg-accent-strong text-xs font-semibold text-white"
          >
            <Camera className="mr-1.5 size-3.5" />
            Đổi ảnh khác
          </Button>
        </div>
      </div>
    </div>
  );
}

function UploadAvatarModal({
  currentAvatarSrc,
  onClose,
  onSuccess,
}: {
  currentAvatarSrc: string;
  onClose: () => void;
  onSuccess: (newUrl: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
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
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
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
      <div className="animate-in zoom-in-95 relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl transition-all duration-200 sm:p-7">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="bg-accent-soft text-accent ring-accent/20 flex size-10 items-center justify-center rounded-xl ring-1">
              <Camera className="size-5" />
            </div>
            <div>
              <h2 id="upload-avatar-title" className="text-base font-bold text-slate-900">
                Cập nhật ảnh đại diện
              </h2>
              <p className="text-xs text-slate-500">Hỗ trợ PNG, JPG, WEBP hoặc GIF (tối đa 5MB)</p>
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

        {errorMessage && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-600" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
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
              <div className="relative size-36 overflow-hidden rounded-full border-4 border-emerald-500/30 bg-slate-50 shadow-md">
                <img src={previewUrl} alt="Ảnh xem trước" className="size-full object-cover" />
              </div>
              <div className="text-center">
                <p className="max-w-[280px] truncate text-xs font-semibold text-slate-800">
                  {selectedFile.name}
                </p>
                <p className="text-[11px] text-slate-500">{formatFileSize(selectedFile.size)}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                className="gap-1.5 text-xs"
              >
                <Upload className="size-3.5" />
                Chọn ảnh khác
              </Button>
            </div>
          ) : (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-7 text-center transition-colors ${
                isDragging
                  ? 'border-accent bg-accent-soft/40'
                  : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-slate-100/60'
              }`}
            >
              <div className="relative mb-3 size-20 overflow-hidden rounded-full border border-slate-200 bg-white">
                <img
                  src={currentAvatarSrc}
                  alt="Ảnh hiện tại"
                  className="size-full object-cover opacity-80"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                  <UploadCloud className="size-6 text-white" />
                </div>
              </div>
              <p className="text-xs font-semibold text-slate-700">
                Kéo thả hình ảnh vào đây, hoặc{' '}
                <span className="text-accent underline">chọn từ thiết bị</span>
              </p>
              <p className="mt-1 text-[11px] text-slate-400">PNG, JPG, WEBP, GIF tối đa 5MB</p>
            </div>
          )}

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
              disabled={isLoading || !selectedFile}
              className="bg-accent hover:bg-accent-strong text-xs font-semibold text-white"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  Đang lưu lên MinIO...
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

export function ProfileAvatar({ user }: ProfileAvatarProps) {
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [avatarTimestamp, setAvatarTimestamp] = useState<number | null>(null);

  const avatarSrc =
    imageError || !user.avatarUrl
      ? '/default-avatar.svg'
      : avatarTimestamp
        ? `${user.avatarUrl}${user.avatarUrl.includes('?') ? '&' : '?'}t=${avatarTimestamp}`
        : user.avatarUrl;

  const handleAvatarSuccess = () => {
    setImageError(false);
    setAvatarTimestamp(Date.now());
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className="group relative shrink-0 rounded-full focus:outline-none"
          aria-label="Tùy chọn ảnh đại diện"
        >
          <div className="group-hover:ring-accent/40 relative size-20 cursor-pointer overflow-hidden rounded-full border-2 border-slate-100 shadow-xs transition duration-200 group-hover:ring-2">
            <img
              src={avatarSrc}
              alt={user.name}
              onError={() => setImageError(true)}
              className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            {/* Hover overlay with camera icon */}
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
              <Camera className="size-5 text-white" />
              <span className="mt-0.5 text-[10px] font-medium text-white">Đổi ảnh</span>
            </div>
          </div>
          {/* Active verified badge */}
          <span className="absolute right-0 bottom-0 grid size-5 place-items-center rounded-full bg-emerald-500 ring-2 ring-white">
            <CheckCircle2 className="size-3.5 text-white" />
          </span>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="start" className="w-48">
          <DropdownMenuItem
            onClick={() => setIsViewOpen(true)}
            className="flex cursor-pointer items-center gap-2"
          >
            <Eye className="size-4 text-slate-500" />
            <span>Xem ảnh đại diện</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => setIsUploadOpen(true)}
            className="flex cursor-pointer items-center gap-2"
          >
            <Camera className="size-4 text-slate-500" />
            <span>Cập nhật ảnh đại diện</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {isViewOpen && (
        <ViewAvatarModal
          avatarSrc={avatarSrc}
          userName={user.name}
          onClose={() => setIsViewOpen(false)}
          onOpenUpload={() => setIsUploadOpen(true)}
        />
      )}

      {isUploadOpen && (
        <UploadAvatarModal
          currentAvatarSrc={avatarSrc}
          onClose={() => setIsUploadOpen(false)}
          onSuccess={handleAvatarSuccess}
        />
      )}
    </>
  );
}
