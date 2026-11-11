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
  compactOnMobile = false,
  homeHref,
  isSidebarExpanded = true,
  onItemClick,
}: SidebarBrandProps) {
  const { config } = useSystemConfig();
  const [logoError, setLogoError] = useState(false);
  const [faviconError, setFaviconError] = useState(false);

  const logoSrc = !logoError && config.logoUrl ? config.logoUrl : '/login/logo.webp';
  const faviconSrc = !faviconError && config.faviconUrl ? config.faviconUrl : '/favicon.ico';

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
          className="flex size-10 items-center justify-center rounded-full transition-colors outline-none hover:bg-slate-200/60 focus-visible:ring-2 focus-visible:ring-[#0B57D0]/40 dark:hover:bg-slate-800"
          aria-label={config.systemName || 'IUH - KSTN Management'}
        >
          <img
            src={faviconSrc}
            onError={() => setFaviconError(true)}
            alt={config.shortName || 'Logo'}
            className="size-7 object-contain"
          />
        </Link>
      </SimpleTooltip>
    );
  }

  return (
    <Link
      href={homeHref}
      onClick={onItemClick}
      className="flex items-center gap-2 rounded-xl p-1 transition-colors outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#0B57D0]/40"
      title={config.systemName || 'IUH - KSTN Management'}
    >
      {compactOnMobile ? (
        <>
          <img
            src={faviconSrc}
            onError={() => setFaviconError(true)}
            alt={config.shortName || 'Logo'}
            className="size-8 shrink-0 object-contain sm:hidden"
          />
          <img
            src={logoSrc}
            onError={() => setLogoError(true)}
            alt={config.systemName || 'Logo IUH'}
            className="hidden h-9 w-auto max-w-[170px] shrink-0 object-contain sm:block"
          />
        </>
      ) : (
        <img
          src={logoSrc}
          onError={() => setLogoError(true)}
          alt={config.systemName || 'Logo IUH'}
          className="h-8 w-auto max-w-[155px] object-contain sm:h-9 sm:max-w-[170px]"
        />
      )}
    </Link>
  );
}
