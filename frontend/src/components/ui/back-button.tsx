'use client';

import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface BackButtonProps {
  fallbackUrl?: string;
  className?: string;
  title?: string;
  onClick?: () => void;
}

export function BackButton({
  fallbackUrl = '/dashboard',
  className,
  title = 'Quay lại',
  onClick,
}: BackButtonProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onClick) {
      onClick();
      return;
    }
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackUrl);
    }
  };

  return (
    <Button
      type="button"
      onClick={handleBack}
      variant="ghost"
      title={title}
      aria-label={title}
      className={cn(
        'text-fg-muted hover:bg-surface-2 hover:text-fg active:bg-surface-3 dark:hover:bg-surface-3 size-9 shrink-0 cursor-pointer place-items-center rounded-full border-0 p-0 shadow-none transition-colors',
        className,
      )}
    >
      <ArrowLeft className="size-5" />
    </Button>
  );
}
