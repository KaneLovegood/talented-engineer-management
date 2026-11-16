import Link from 'next/link';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export const segmentedRowBaseClass =
  'bg-surface-2 text-fg rounded-[4px] first:rounded-t-[20px] last:rounded-b-[20px] transition-colors';

interface SegmentedGroupProps {
  action?: ReactNode;
  ariaLabel?: string;
  children: ReactNode;
  className?: string;
  id?: string;
  subtitle?: ReactNode;
  title?: ReactNode;
}

export function SegmentedGroup({
  action,
  ariaLabel,
  children,
  className,
  id,
  subtitle,
  title,
}: SegmentedGroupProps) {
  return (
    <section id={id} aria-label={ariaLabel} className={cn('space-y-3', className)}>
      {(title || subtitle || action) && (
        <div className="flex flex-wrap items-end justify-between gap-2 px-1">
          <div className="space-y-0.5">
            {title && <h2 className="text-fg text-base font-semibold tracking-tight">{title}</h2>}
            {subtitle && <p className="text-fg-muted text-xs">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className="flex flex-col gap-[2px]">{children}</div>
    </section>
  );
}

interface SegmentedRowBaseProps {
  className?: string;
  icon?: ReactNode;
  label: ReactNode;
  right?: ReactNode;
  sublabel?: ReactNode;
  value?: ReactNode;
}

type SegmentedRowProps =
  | (SegmentedRowBaseProps & {
      href: string;
      onClick?: never;
    })
  | (SegmentedRowBaseProps & {
      href?: never;
      onClick: () => void;
    })
  | (SegmentedRowBaseProps & {
      href?: never;
      onClick?: never;
    });

function SegmentedRowInner({ icon, label, right, sublabel, value }: SegmentedRowBaseProps) {
  return (
    <div className="flex min-h-[68px] w-full items-center gap-4 px-5 py-3.5 sm:px-6">
      {icon && (
        <div
          className="text-fg-muted flex size-5 shrink-0 items-center justify-center"
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="text-fg-muted text-xs font-medium">{label}</div>
        {value !== undefined && value !== null && (
          <div className="text-fg mt-0.5 text-sm font-medium break-words sm:text-[15px]">
            {value}
          </div>
        )}
        {sublabel && <div className="text-fg-subtle mt-0.5 text-xs">{sublabel}</div>}
      </div>
      {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
    </div>
  );
}

export function SegmentedRow(props: SegmentedRowProps) {
  const { className, ...rest } = props;

  if ('href' in props && props.href) {
    return (
      <Link
        href={props.href}
        className={cn(
          segmentedRowBaseClass,
          'hover:bg-surface-3/70 focus-visible:ring-accent block focus:outline-none focus-visible:ring-2',
          className,
        )}
      >
        <SegmentedRowInner {...rest} />
      </Link>
    );
  }

  if ('onClick' in props && props.onClick) {
    return (
      <button
        type="button"
        onClick={props.onClick}
        className={cn(
          segmentedRowBaseClass,
          'hover:bg-surface-3/70 focus-visible:ring-accent w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2',
          className,
        )}
      >
        <SegmentedRowInner {...rest} />
      </button>
    );
  }

  return (
    <div className={cn(segmentedRowBaseClass, className)}>
      <SegmentedRowInner {...rest} />
    </div>
  );
}
