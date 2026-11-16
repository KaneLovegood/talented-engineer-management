'use client';

import { Camera, X } from 'lucide-react';
import React, { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { getAvatarBgClass, getAvatarInitial } from '@/lib/avatar-colors';
import { cn } from '@/lib/utils';

interface ViewAvatarModalProps {
  avatarSrc?: string | null;
  hasCustomImage: boolean;
  onClose: () => void;
  onOpenUpload: () => void;
  userName: string;
}

export function ViewAvatarModal({
  avatarSrc,
  hasCustomImage,
  onClose,
  onOpenUpload,
  userName,
}: ViewAvatarModalProps) {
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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const initialLetter = getAvatarInitial(userName);
  const avatarBgClass = getAvatarBgClass(userName);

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
      <div className="animate-in zoom-in-95 border-line bg-surface relative w-full max-w-sm rounded-2xl border p-6 shadow-xl transition-all duration-200 sm:rounded-3xl sm:p-7">
        <div className="border-line/70 flex items-start justify-between border-b pb-4">
          <div>
            <h2 id="view-avatar-title" className="text-fg text-base font-bold">
              Ảnh đại diện
            </h2>
            <p className="text-fg-muted text-xs">{userName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg rounded-full p-1.5 transition"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="my-6 flex justify-center">
          <div className="relative size-56 overflow-hidden rounded-full shadow-md sm:size-64">
            {hasCustomImage && avatarSrc ? (
              <img src={avatarSrc} alt={userName} className="size-full object-cover" />
            ) : (
              <div
                className={cn(
                  'flex size-full items-center justify-center text-7xl font-bold text-white select-none',
                  avatarBgClass,
                )}
              >
                {initialLetter}
              </div>
            )}
          </div>
        </div>

        <div className="border-line/70 flex items-center justify-end gap-2.5 border-t pt-4">
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            onClick={onClose}
          >
            Đóng
          </Button>
          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            size="pill-sm"
            onClick={() => {
              onClose();
              onOpenUpload();
            }}
          >
            <Camera className="mr-1.5 size-3.5" />
            Đổi ảnh khác
          </Button>
        </div>
      </div>
    </div>
  );
}
