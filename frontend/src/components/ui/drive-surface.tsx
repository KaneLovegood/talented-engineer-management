import type { HTMLAttributes, ReactNode } from 'react';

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

/**
 * Rounded main sheet whose inner scroll container is clipped by a concentric
 * rounded wrapper on desktop so the scrollbar curves into the top/bottom corners
 * like Google Drive. Falls back to standard document scroll below `lg`.
 */
export function DriveSheetMain({
  backdrop,
  children,
  className,
  footer,
  header,
  scrollClassName,
  ...props
}: HTMLAttributes<HTMLElement> & {
  backdrop?: ReactNode;
  footer?: ReactNode;
  header?: ReactNode;
  scrollClassName?: string;
}) {
  return (
    <main
      className={cn(
        'bg-bg text-fg drive-sheet-host min-h-dvh pt-18 pb-24 transition-[padding-left] duration-200 sm:pt-20 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)',
        className,
      )}
      {...props}
    >
      <div className="drive-sheet-clip relative">
        {backdrop ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
          >
            {backdrop}
          </div>
        ) : null}
        {header ? (
          <div
            data-drive-sheet-header=""
            className="sticky top-16 z-20 shrink-0 lg:static lg:z-auto"
          >
            {header}
          </div>
        ) : null}
        <div className={cn('drive-sheet-scroll', backdrop && 'relative z-10', scrollClassName)}>
          {children}
        </div>
        {footer ? (
          <div data-drive-sheet-footer="" className="shrink-0">
            {footer}
          </div>
        ) : null}
      </div>
    </main>
  );
}
