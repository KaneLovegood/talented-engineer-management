'use client';

import { Camera, CheckCircle2, Eye } from 'lucide-react';
import React, { useState } from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { AuthUser } from '@/features/auth/types/auth.types';
import { UploadAvatarModal } from '@/features/users/components/upload-avatar-modal';
import { ViewAvatarModal } from '@/features/users/components/view-avatar-modal';
import { getAvatarBgClass, getAvatarInitial } from '@/lib/avatar-colors';
import { cn } from '@/lib/utils';

export interface ProfileAvatarProps {
  showVerifiedBadge?: boolean;
  size?: 'md' | 'lg';
  user: AuthUser;
}

export function ProfileAvatar({
  showVerifiedBadge = false,
  size = 'md',
  user,
}: ProfileAvatarProps) {
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [avatarTimestamp, setAvatarTimestamp] = useState<number | null>(null);

  const hasAvatarImage = Boolean(user.avatarUrl) && !imageError;
  const initialLetter = getAvatarInitial(user.name);
  const avatarBgClass = getAvatarBgClass(user.name);

  const avatarSrc = hasAvatarImage
    ? avatarTimestamp
      ? `${user.avatarUrl}${user.avatarUrl!.includes('?') ? '&' : '?'}t=${avatarTimestamp}`
      : user.avatarUrl
    : null;

  const handleAvatarSuccess = () => {
    setImageError(false);
    setAvatarTimestamp(Date.now());
  };

  const sizeClass = size === 'lg' ? 'size-20 sm:size-24' : 'size-12 sm:size-14';
  const letterClass = size === 'lg' ? 'text-3xl sm:text-4xl' : 'text-xl sm:text-2xl';

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className="group focus-visible:ring-accent relative shrink-0 rounded-full focus:outline-none focus-visible:ring-2"
          aria-label="Tùy chọn ảnh đại diện"
        >
          <div
            className={cn(
              'relative cursor-pointer overflow-hidden rounded-full shadow-2xs transition duration-200 group-hover:shadow-md',
              sizeClass,
            )}
          >
            {hasAvatarImage && avatarSrc ? (
              <img
                src={avatarSrc}
                alt={user.name}
                onError={() => setImageError(true)}
                className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div
                className={cn(
                  'flex size-full items-center justify-center font-semibold text-white transition-transform duration-300 select-none group-hover:scale-105',
                  avatarBgClass,
                )}
              >
                <span className={letterClass}>{initialLetter}</span>
              </div>
            )}

            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
              <Camera className={size === 'lg' ? 'size-5 text-white' : 'size-4 text-white'} />
            </div>
          </div>

          {showVerifiedBadge && (
            <span
              aria-hidden="true"
              className="ring-surface absolute right-0 bottom-0 grid size-5 place-items-center rounded-full bg-emerald-500 text-white shadow-xs ring-2"
            >
              <CheckCircle2 className="size-3.5" />
            </span>
          )}
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          className="border-line bg-surface w-52 rounded-2xl border p-1.5 shadow-lg"
        >
          <DropdownMenuItem
            onClick={() => setIsViewOpen(true)}
            className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium"
          >
            <Eye className="text-fg-muted size-4" />
            <span>Xem ảnh đại diện</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => setIsUploadOpen(true)}
            className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium"
          >
            <Camera className="text-accent size-4" />
            <span>Cập nhật ảnh đại diện</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {isViewOpen && (
        <ViewAvatarModal
          avatarSrc={avatarSrc}
          hasCustomImage={hasAvatarImage}
          userName={user.name}
          onClose={() => setIsViewOpen(false)}
          onOpenUpload={() => setIsUploadOpen(true)}
        />
      )}

      {isUploadOpen && (
        <UploadAvatarModal
          currentAvatarSrc={avatarSrc}
          hasCustomImage={hasAvatarImage}
          userName={user.name}
          onClose={() => setIsUploadOpen(false)}
          onSuccess={handleAvatarSuccess}
        />
      )}
    </>
  );
}
