'use client';

import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';

interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
}

export function CopyButton({ value, label = 'Sao chép', className }: CopyButtonProps) {
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const [failedValue, setFailedValue] = useState<string | null>(null);
  const copied = copiedValue === value;
  const failed = failedValue === value;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <>
      <Button
        type="button"
        variant="drive-ghost"
        size="icon-xs"
        className={className}
        disabled={!value}
        title={copied ? 'Đã sao chép' : label}
        aria-label={copied ? 'Đã sao chép' : label}
        onClick={async (event) => {
          event.stopPropagation();
          clearTimeout(timer.current);
          try {
            await navigator.clipboard.writeText(value);
            setCopiedValue(value);
            setFailedValue(null);
            timer.current = setTimeout(() => setCopiedValue(null), 2000);
          } catch {
            setCopiedValue(null);
            setFailedValue(value);
          }
        }}
      >
        {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
      </Button>
      <span className="sr-only" role="status">
        {failed ? 'Không thể sao chép. Vui lòng thử lại.' : copied ? 'Đã sao chép' : ''}
      </span>
    </>
  );
}
