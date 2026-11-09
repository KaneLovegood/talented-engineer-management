'use client';

import { LayoutGrid, List } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ViewModeSwitchProps {
  value: 'grid' | 'list';
  onChange: (value: 'grid' | 'list') => void;
  label: string;
  compact?: boolean;
  className?: string;
}

export function ViewModeSwitch({
  value,
  onChange,
  label,
  compact = false,
  className,
}: ViewModeSwitchProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'bg-drive-surface inline-flex items-center rounded-full border border-slate-300/80 p-0.5 shadow-2xs',
        className,
      )}
    >
      {(['list', 'grid'] as const).map((mode) => {
        const Icon = mode === 'list' ? List : LayoutGrid;
        const title = mode === 'list' ? 'Chế độ danh sách' : 'Chế độ lưới';
        return (
          <Button
            key={mode}
            type="button"
            shape="pill"
            variant="drive-ghost"
            size={compact ? 'icon-sm' : 'icon'}
            title={title}
            aria-label={title}
            aria-pressed={value === mode}
            onClick={() => onChange(mode)}
            className={
              value === mode
                ? 'bg-drive-blue-container text-drive-blue-on-container hover:bg-drive-blue-container hover:text-drive-blue-on-container'
                : 'text-slate-500 hover:text-slate-900'
            }
          >
            <Icon className={compact ? 'size-3.5' : 'size-4'} />
          </Button>
        );
      })}
    </div>
  );
}
