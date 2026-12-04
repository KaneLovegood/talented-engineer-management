'use client';

import { useState } from 'react';

interface StudentAvatarProps {
  avatarUrl?: string | null;
  className?: string;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

function getInitials(name?: string): string {
  if (!name) {
    return '?';
  }
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function StudentAvatar({
  avatarUrl,
  className = '',
  name,
  size = 'md',
}: StudentAvatarProps) {
  const [hasError, setHasError] = useState(false);

  const sizeClasses = {
    sm: 'size-7 text-[11px]',
    md: 'size-9 text-xs',
    lg: 'size-12 text-sm',
    xl: 'size-14 text-base sm:size-[68px] sm:text-xl',
  };

  if (avatarUrl && !hasError) {
    return (
      <img
        key={avatarUrl}
        src={avatarUrl}
        alt={name ?? 'Avatar'}
        onError={() => {
          setHasError(true);
        }}
        className={`${sizeClasses[size]} shrink-0 rounded-full border border-slate-200 object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`bg-accent-soft text-accent grid ${sizeClasses[size]} shrink-0 place-items-center rounded-full font-bold ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
