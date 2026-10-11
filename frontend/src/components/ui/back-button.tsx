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
      variant="outline"
      title={title}
      aria-label={title}
      className={cn(
        'hover:text-accent hover:border-accent-line border-line bg-surface text-fg-muted hover:bg-surface-2 grid size-8 cursor-pointer place-items-center rounded-lg border shadow-2xs transition-colors',
        className,
      )}
    >
      <ArrowLeft className="size-4" />
    </Button>
  );
}
