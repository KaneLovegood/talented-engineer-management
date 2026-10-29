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
        'size-9 shrink-0 cursor-pointer place-items-center rounded-full border-0 p-0 text-slate-600 shadow-none transition-colors hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200',
        className,
      )}
    >
      <ArrowLeft className="size-5" />
    </Button>
  );
}
