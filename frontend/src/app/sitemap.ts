import type { MetadataRoute } from 'next';

import { clientEnv } from '@/config/env';

type ChangeFreq = 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';

const defaultRoutes = [
  { path: '', priority: 1.0 },
  { path: '/login', priority: 0.9 },
  { path: '/register/student', priority: 0.8 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const currentDate = new Date();
  const defaultSiteUrl = (clientEnv.NEXT_PUBLIC_APP_URL || 'https://kstn.fit.iuh.edu.vn').replace(
    /\/$/,
    '',
  );

  const backendUrl = (
    process.env.BACKEND_URL ??
    (process.env.NODE_ENV === 'production' ? 'http://backend:3000' : 'http://localhost:3000')
  ).replace(/\/$/, '');

  let siteUrl = defaultSiteUrl;
  let sitemapEnabled = true;
  let sitemapChangeFreq: ChangeFreq = 'weekly';
  let sitemapPriority = 0.8;
  let sitemapCustomUrls = '';

  try {
    const res = await fetch(`${backendUrl}/api/system-config`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const config = await res.json();
      if (config.canonicalUrl) {
        siteUrl = config.canonicalUrl.replace(/\/$/, '');
      }
      if (config.sitemapEnabled !== undefined) {
        sitemapEnabled = Boolean(config.sitemapEnabled);
      }
      if (config.sitemapChangeFreq) {
        sitemapChangeFreq = config.sitemapChangeFreq as ChangeFreq;
      }
      if (typeof config.sitemapPriority === 'number') {
        sitemapPriority = config.sitemapPriority;
      }
      if (config.sitemapCustomUrls) {
        sitemapCustomUrls = config.sitemapCustomUrls;
      }
    }
  } catch {
    // Fall back to defaults if backend is unreachable or during build
  }

  if (!sitemapEnabled) {
    return [];
  }

  // Parse additional custom URLs if configured
  const customPaths = sitemapCustomUrls
    .split(/[\r\n,]+/)
    .map((p) => p.trim())
    .filter((p) => Boolean(p));

  const items: MetadataRoute.Sitemap = defaultRoutes.map((r) => ({
    url: `${siteUrl}${r.path}`,
    lastModified: currentDate,
    changeFrequency: sitemapChangeFreq,
    priority: r.priority,
  }));

  for (const rawPath of customPaths) {
    const fullUrl = rawPath.startsWith('http')
      ? rawPath
      : `${siteUrl}${rawPath.startsWith('/') ? rawPath : `/${rawPath}`}`;
    if (!items.some((i) => i.url === fullUrl)) {
      items.push({
        url: fullUrl,
        lastModified: currentDate,
        changeFrequency: sitemapChangeFreq,
        priority: sitemapPriority,
      });
    }
  }

  return items;
}
