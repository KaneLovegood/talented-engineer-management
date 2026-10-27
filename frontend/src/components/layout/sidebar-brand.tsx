'use client';

import Link from 'next/link';
import React, { useState } from 'react';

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
      <Link
        href={homeHref}
        onClick={onItemClick}
        className="focus-visible:ring-accent/40 flex w-full items-center justify-center rounded-lg py-1 outline-none focus-visible:ring-2"
        title={config.systemName || 'IUH - KSTN Management'}
      >
        <img
          src={faviconSrc}
          onError={() => setFaviconError(true)}
          alt={config.shortName || 'Logo'}
          className="size-7 object-contain"
        />
      </Link>
    );
  }

  return (
    <Link
      href={homeHref}
      onClick={onItemClick}
      className="focus-visible:ring-accent/40 flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2"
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
