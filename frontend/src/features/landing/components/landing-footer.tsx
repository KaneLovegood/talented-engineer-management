'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';

import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';

import type { LandingSystemInfo } from '../types/landing.types';

interface LandingFooterProps {
  systemInfo: LandingSystemInfo;
}

export function LandingFooter({ systemInfo }: LandingFooterProps) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <LandingFooterContent systemInfo={systemInfo} />
    </QueryClientProvider>
  );
}

function LandingFooterContent({ systemInfo }: LandingFooterProps) {
  const { config, dataUpdatedAt } = useSystemConfig();
  const contact = dataUpdatedAt > 0 ? config : systemInfo;

  return (
    <footer className="mx-auto max-w-[1160px] px-4 pb-12 sm:px-6 lg:px-8 lg:pb-16">
      <div
        style={{
          background: 'var(--lp-closing-bg)',
          boxShadow: 'var(--lp-card-shadow), 0 0 0 1px var(--lp-ring)',
        }}
        className="rounded-[28px] px-6 py-8 sm:px-10"
      >
        <p className="font-[family-name:var(--font-hanken)] text-sm font-bold text-(--lp-fg)">
          {contact.institutionName}
        </p>
        <div className="mt-2 flex flex-col gap-2 text-xs text-(--lp-fg-muted) sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
          {contact.address ? (
            <span className="inline-flex min-w-0 items-start gap-1.5 break-words">
              <MapPin className="size-3.5 shrink-0 text-(--lp-accent-text)" aria-hidden="true" />
              {contact.address}
            </span>
          ) : null}
          {contact.contactEmail ? (
            <a
              href={`mailto:${contact.contactEmail}`}
              className="inline-flex min-w-0 items-center gap-1.5 break-all hover:text-(--lp-accent-text) hover:underline"
            >
              <Mail className="size-3.5 shrink-0 text-(--lp-accent-text)" aria-hidden="true" />
              {contact.contactEmail}
            </a>
          ) : null}
          {contact.contactPhone ? (
            <a
              href={`tel:${contact.contactPhone}`}
              className="inline-flex min-w-0 items-center gap-1.5 break-all hover:text-(--lp-accent-text) hover:underline"
            >
              <Phone className="size-3.5 shrink-0 text-(--lp-accent-text)" aria-hidden="true" />
              {contact.contactPhone}
            </a>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
