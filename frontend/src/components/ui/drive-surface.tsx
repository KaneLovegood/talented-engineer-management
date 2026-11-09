import type { HTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

/** Tonal section container shared by forms and detail views. */
export function DriveSurface({
  as: Tag = 'div',
  className,
  ...props
}: HTMLAttributes<HTMLElement> & { as?: 'div' | 'section' }) {
  return (
    <Tag
      className={cn('bg-drive-bg rounded-2xl border border-slate-200/80 p-4.5 sm:p-5.5', className)}
      {...props}
    />
  );
}

/** White metadata tile. Contents remain owned by the feature. */
export function AttributeCard({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'group flex flex-col justify-between rounded-xl border border-slate-200/60 bg-white p-3.5 text-slate-900 shadow-2xs transition-all hover:border-slate-300/80 hover:shadow-xs',
        className,
      )}
      {...props}
    />
  );
}

/** Decorative icon container; supply a named control separately for actions. */
export function IconTile({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'text-drive-blue dark:bg-drive-blue-container flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50',
        className,
      )}
      {...props}
    />
  );
}
