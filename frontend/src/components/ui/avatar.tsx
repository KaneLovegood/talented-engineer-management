import Image from 'next/image';
import * as React from 'react';

export type UserStatus = 'ACTIVE' | 'BUSY' | 'DISABLED' | string;

export interface UserAvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  name: string;
  imageUrl?: string | null;
  status?: UserStatus;
  size?: 'sm' | 'md' | 'lg';
  showStatus?: boolean;
}

export function getUserInitials(name: string): string {
  if (!name) {
    return 'U';
  }
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getStatusDotConfig(status?: UserStatus): {
  colorClass: string;
  label: string;
} {
  switch (status?.toUpperCase()) {
    case 'ACTIVE':
      return {
        colorClass: 'bg-emerald-500',
        label: 'Hoạt động',
      };
    case 'BUSY':
      return {
        colorClass: 'bg-rose-500',
        label: 'Đang bận',
      };
    case 'DISABLED':
    case 'INACTIVE':
    default:
      return {
        colorClass: 'bg-slate-400',
        label: status === 'DISABLED' ? 'Ngưng hoạt động' : 'Không xác định',
      };
  }
}

export function UserAvatar({
  name,
  imageUrl,
  status,
  size = 'md',
  showStatus = true,
  className = '',
  ...props
}: UserAvatarProps) {
  const sizeClasses = {
    sm: 'size-8 text-xs',
    md: 'size-10 text-xs',
    lg: 'size-12 text-sm',
  };

  const dotSizeClasses = {
    sm: 'size-2.5 -bottom-0.5 -right-0.5 ring-1.5',
    md: 'size-3 -bottom-0.5 -right-0.5 ring-2',
    lg: 'size-3.5 -bottom-0.5 -right-0.5 ring-2',
  };

  const statusConfig = getStatusDotConfig(status);

  return (
    <div className={`relative inline-block shrink-0 ${className}`} {...props}>
      <div
        className={`flex items-center justify-center rounded-full border border-[#002b6b]/15 bg-gradient-to-br from-[#002b6b]/10 to-[#1a428a]/20 font-bold text-[#002b6b] shadow-2xs ${sizeClasses[size]}`}
      >
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={name}
            width={size === 'lg' ? 48 : size === 'md' ? 40 : 32}
            height={size === 'lg' ? 48 : size === 'md' ? 40 : 32}
            className="size-full rounded-full object-cover"
            unoptimized={imageUrl.startsWith('data:') || imageUrl.startsWith('blob:')}
          />
        ) : (
          <span>{getUserInitials(name)}</span>
        )}
      </div>

      {showStatus && status && (
        <span
          title={statusConfig.label}
          aria-label={statusConfig.label}
          className={`absolute rounded-full ring-white transition-transform ${statusConfig.colorClass} ${dotSizeClasses[size]}`}
        />
      )}
    </div>
  );
}
