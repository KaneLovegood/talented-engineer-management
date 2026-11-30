'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Fragment } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { cn } from '@/lib/utils';

export interface BreadcrumbItem {
  href?: string;
  label: string;
  onClick?: () => void;
}

interface BreadcrumbBackProps {
  ancestors?: BreadcrumbItem[];
  backLabel: string;
  currentClassName?: string;
  currentLabel: string;
  href: string;
  onBack?: () => void;
  parentLabel: string;
}

export function BreadcrumbBack({
  ancestors,
  backLabel,
  currentClassName,
  currentLabel,
  href,
  onBack,
  parentLabel,
}: BreadcrumbBackProps) {
  const trail =
    ancestors && ancestors.length > 0 ? ancestors : [{ href, label: parentLabel, onClick: onBack }];

  return (
    <div className="flex min-w-0 items-center gap-3">
      <BackButton fallbackUrl={href} onClick={onBack} title={backLabel} className="size-10" />
      <nav
        aria-label="Breadcrumb"
        className="hidden min-w-0 items-center gap-1.5 text-sm font-medium text-slate-500 sm:flex sm:gap-2 dark:text-neutral-400"
      >
        {trail.map((item, idx) => (
          <Fragment key={`${item.label}-${idx}`}>
            {item.href ? (
              <Link
                href={item.href}
                onClick={item.onClick}
                className="hover:text-drive-blue focus-visible:outline-drive-blue shrink-0 rounded-sm px-1 py-0.5 transition-colors focus-visible:outline-2"
              >
                {item.label}
              </Link>
            ) : (
              <button
                type="button"
                onClick={item.onClick}
                className="hover:text-drive-blue focus-visible:outline-drive-blue shrink-0 cursor-pointer rounded-sm px-1 py-0.5 transition-colors focus-visible:outline-2"
              >
                {item.label}
              </button>
            )}
            <ChevronRight
              aria-hidden="true"
              className="size-3.5 shrink-0 text-slate-400 dark:text-neutral-500"
            />
          </Fragment>
        ))}
        <span
          aria-current="page"
          className={cn(
            'truncate px-1 py-0.5 font-semibold text-slate-800 dark:text-neutral-100',
            currentClassName,
          )}
        >
          {currentLabel}
        </span>
      </nav>
    </div>
  );
}
