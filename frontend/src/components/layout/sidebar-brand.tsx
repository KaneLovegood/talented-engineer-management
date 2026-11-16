'use client';

import Link from 'next/link';
import React, { useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';

interface SidebarBrandProps {
  compactOnMobile?: boolean;
  homeHref: string;
  isSidebarExpanded?: boolean;
  onItemClick?: () => void;
}

export function SidebarBrand({
  compactOnMobile = true,
  homeHref,
  isSidebarExpanded = true,
  onItemClick,
}: SidebarBrandProps) {
  const { config } = useSystemConfig();
  const [logoError, setLogoError] = useState(false);
  const [faviconError, setFaviconError] = useState(false);

  const logoSrc = !logoError && config.logoUrl ? config.logoUrl : '/login/logo.webp';
  const compactLogoSrc = !faviconError ? '/iuh.svg' : (config.faviconUrl || '/favicon.ico');

  if (!isSidebarExpanded) {
    return (
      <SimpleTooltip
        side="right"
        content={config.systemName || 'IUH - KSTN Management'}
        sideOffset={8}
      >
        <Link
          href={homeHref}
          onClick={onItemClick}
          className="focus-visible:ring-accent/40 flex size-10 items-center justify-center rounded-full transition-colors outline-none hover:bg-slate-200/60 focus-visible:ring-2 dark:hover:bg-slate-800"
          aria-label={config.systemName || 'IUH - KSTN Management'}
        >
          <img
            src={compactLogoSrc}
            onError={() => setFaviconError(true)}
            alt={config.shortName || 'Logo'}
            className="h-8 w-auto object-contain"
          />
        </Link>
      </SimpleTooltip>
    );
  }

  return (
    <Link
      href={homeHref}
      onClick={onItemClick}
      className="focus-visible:ring-accent/40 flex items-center gap-2 rounded-xl p-1 transition-colors outline-none hover:opacity-90 focus-visible:ring-2"
      title={config.systemName || 'IUH - KSTN Management'}
    >
      {compactOnMobile ? (
        <>
          <img
            src={compactLogoSrc}
            onError={() => setFaviconError(true)}
            alt={config.shortName || 'Logo'}
            className="h-9 w-auto max-w-[42px] shrink-0 object-contain sm:hidden"
          />
          <img
            src={logoSrc}
            onError={() => setLogoError(true)}
            alt={config.systemName || 'Logo IUH'}
            className="hidden h-10 w-auto max-w-[175px] shrink-0 object-contain sm:block"
          />
        </>
      ) : (
        <img
          src={logoSrc}
          onError={() => setLogoError(true)}
          alt={config.systemName || 'Logo IUH'}
          className="h-10 w-auto max-w-[160px] object-contain sm:h-10.5 sm:max-w-[165px]"
        />
      )}
    </Link>
  );
}
