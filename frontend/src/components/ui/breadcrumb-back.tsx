'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';

import { BackButton } from '@/components/ui/back-button';

interface BreadcrumbBackProps {
  href: string;
  parentLabel: string;
  currentLabel: string;
  backLabel: string;
  onBack?: () => void;
}

export function BreadcrumbBack({
  href,
  parentLabel,
  currentLabel,
  backLabel,
  onBack,
}: BreadcrumbBackProps) {
  return (
    <div className="flex items-center gap-3">
      <BackButton fallbackUrl={href} onClick={onBack} title={backLabel} className="size-10" />
      <nav
        aria-label="Breadcrumb"
        className="hidden items-center gap-2 text-sm font-medium text-slate-500 sm:flex dark:text-neutral-400"
      >
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="hover:text-drive-blue focus-visible:outline-drive-blue cursor-pointer rounded-sm px-1 py-0.5 transition-colors focus-visible:outline-2"
          >
            {parentLabel}
          </button>
        ) : (
          <Link
            href={href}
            className="hover:text-drive-blue focus-visible:outline-drive-blue rounded-sm px-1 py-0.5 transition-colors focus-visible:outline-2"
          >
            {parentLabel}
          </Link>
        )}
        <ChevronRight
          aria-hidden="true"
          className="size-3.5 text-slate-400 dark:text-neutral-500"
        />
        <span
          aria-current="page"
          className="px-1 py-0.5 font-semibold text-slate-800 dark:text-neutral-100"
        >
          {currentLabel}
        </span>
      </nav>
    </div>
  );
}
