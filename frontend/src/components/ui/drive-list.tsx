import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

export function DriveList({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div className={cn('min-h-0 min-w-0 overflow-hidden rounded-t-2xl', className)} {...props} />
  );
}

export function DriveListHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'table-header-brand sticky top-0 z-10 grid items-center gap-4 border-b px-4 py-2.5 text-xs font-semibold select-none sm:px-5 sm:text-sm',
        className,
      )}
      {...props}
    />
  );
}

type DriveListRowProps =
  ({ as: 'button' } & ComponentProps<'button'>) | ({ as?: 'div' } & ComponentProps<'div'>);

export function DriveListRow(props: DriveListRowProps) {
  const { className, ...rowProps } = props;
  const rowClassName = cn(
    'group grid min-h-12 cursor-pointer items-center gap-4 border-b border-slate-200 px-4 py-2.5 text-sm text-slate-700 transition-colors duration-150 select-none hover:bg-slate-100 sm:px-5 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70',
    className,
  );
  if (rowProps.as === 'button') {
    const { as: Tag, ...buttonProps } = rowProps;
    return <Tag type="button" {...buttonProps} className={rowClassName} />;
  }

  const { as: Tag = 'div', ...divProps } = rowProps;
  return <Tag {...divProps} className={rowClassName} />;
}
