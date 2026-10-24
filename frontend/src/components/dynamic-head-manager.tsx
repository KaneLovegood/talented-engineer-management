'use client';

import { useEffect } from 'react';

import { getSystemConfig } from '@/features/system-config/api/system-config.api';
import type { SystemConfig } from '@/features/system-config/types/system-config.types';

const STORAGE_KEY = 'kstn_system_config_v1';

function applyFavicon(faviconUrl?: string) {
  if (typeof document === 'undefined' || !faviconUrl) {
    return;
  }
  const trimmed = faviconUrl.trim();
  if (!trimmed) {
    return;
  }

  const rels = ['icon', 'shortcut icon', 'apple-touch-icon'];
  let updated = false;

  rels.forEach((rel) => {
    const links = document.querySelectorAll<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (links.length > 0) {
      links.forEach((link) => {
        link.href = trimmed;
        updated = true;
      });
    }
  });

  if (!updated) {
    const link = document.createElement('link');
    link.rel = 'icon';
    link.href = trimmed;
    document.head.appendChild(link);
  }
}

function updateMetaTag(nameOrProperty: 'name' | 'property', key: string, content?: string) {
  if (typeof document === 'undefined') {
    return;
  }
  let meta = document.querySelector<HTMLMetaElement>(`meta[${nameOrProperty}="${key}"]`);
  if (!content) {
    if (meta) {
      meta.remove();
    }
    return;
  }
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(nameOrProperty, key);
    document.head.appendChild(meta);
  }
  meta.content = content;
}

function updateCanonicalLink(url?: string) {
  if (typeof document === 'undefined') {
    return;
  }
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!url) {
    if (link) {
      link.remove();
    }
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = url;
}

function applyGoogleAnalytics(measurementId?: string) {
  if (typeof document === 'undefined') {
    return;
  }
  const existingScript = document.getElementById('kstn-gtag-script');
  const cleanId = measurementId?.trim();

  if (!cleanId) {
    if (existingScript) {
      existingScript.remove();
    }
    const initScript = document.getElementById('kstn-gtag-init');
    if (initScript) {
      initScript.remove();
    }
    return;
  }

  if (existingScript?.getAttribute('data-ga-id') === cleanId) {
    return;
  }

  if (existingScript) {
    existingScript.remove();
  }
  const oldInit = document.getElementById('kstn-gtag-init');
  if (oldInit) {
    oldInit.remove();
  }

  const script = document.createElement('script');
  script.id = 'kstn-gtag-script';
  script.setAttribute('data-ga-id', cleanId);
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${cleanId}`;
  document.head.appendChild(script);

  const inlineScript = document.createElement('script');
  inlineScript.id = 'kstn-gtag-init';
  inlineScript.innerHTML = `
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', '${cleanId}');
  `;
  document.head.appendChild(inlineScript);
}

function applyHeadConfig(config: SystemConfig) {
  if (!config) {
    return;
  }

  // 1. Favicon
  if (config.faviconUrl) {
    applyFavicon(config.faviconUrl);
  }

  const defaultSiteUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://kstn.fit.iuh.edu.vn').replace(
    /\/$/,
    '',
  );
  const siteUrl = config.canonicalUrl?.replace(/\/$/, '') || defaultSiteUrl;
  const rawOg = config.ogImageUrl || '/login/logo.webp';
  const fullOgImageUrl = rawOg.startsWith('http')
    ? rawOg
    : `${defaultSiteUrl}${rawOg.startsWith('/') ? '' : '/'}${rawOg}`;

  // 2. SEO & Open Graph Meta Tags
  updateMetaTag('name', 'description', config.metaDescription);
  updateMetaTag('name', 'keywords', config.metaKeywords);
  updateMetaTag('name', 'robots', config.robotsIndexing ? 'index, follow' : 'noindex, nofollow');
  updateMetaTag('property', 'og:title', config.ogTitle || config.metaTitle);
  updateMetaTag('property', 'og:description', config.ogDescription || config.metaDescription);
  updateMetaTag('property', 'og:image', fullOgImageUrl);
  updateMetaTag('property', 'og:url', siteUrl);
  updateMetaTag('name', 'twitter:title', config.ogTitle || config.metaTitle);
  updateMetaTag('name', 'twitter:description', config.ogDescription || config.metaDescription);
  updateMetaTag('name', 'twitter:image', fullOgImageUrl);

  // 3. Canonical URL
  updateCanonicalLink(config.canonicalUrl);

  // 4. Google Analytics
  applyGoogleAnalytics(config.googleAnalyticsId);
}

export function DynamicHeadManager() {
  useEffect(() => {
    // 1. Cache first
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as SystemConfig;
        applyHeadConfig(parsed);
      }
    } catch {
      // Ignore
    }

    // 2. Fresh network fetch
    void getSystemConfig().then((config) => {
      if (config) {
        applyHeadConfig(config);
      }
    });

    // 3. Event listeners
    const handleCustomUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<SystemConfig>;
      if (customEvent.detail) {
        applyHeadConfig(customEvent.detail);
      }
    };

    const handleStorageUpdate = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as SystemConfig;
          applyHeadConfig(parsed);
        } catch {
          // Ignore
        }
      }
    };

    window.addEventListener('kstn_system_config_updated', handleCustomUpdate);
    window.addEventListener('storage', handleStorageUpdate);

    return () => {
      window.removeEventListener('kstn_system_config_updated', handleCustomUpdate);
      window.removeEventListener('storage', handleStorageUpdate);
    };
  }, []);

  return null;
}

export { DynamicHeadManager as DynamicFavicon };
