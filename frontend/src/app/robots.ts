import type { MetadataRoute } from 'next';

import { clientEnv } from '@/config/env';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const defaultSiteUrl = (clientEnv.NEXT_PUBLIC_APP_URL || 'https://kstn.fit.iuh.edu.vn').replace(
    /\/$/,
    '',
  );

  const backendUrl = (
    process.env.BACKEND_URL ??
    (process.env.NODE_ENV === 'production' ? 'http://backend:3000' : 'http://localhost:3000')
  ).replace(/\/$/, '');

  let siteUrl = defaultSiteUrl;
  let robotsIndexing = true;
  let sitemapEnabled = true;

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
      if (config.robotsIndexing !== undefined) {
        robotsIndexing =
          config.robotsIndexing === true ||
          config.robotsIndexing === 'INDEX_FOLLOW' ||
          config.robotsIndexing === 'true';
      }
      if (config.sitemapEnabled !== undefined) {
        sitemapEnabled = Boolean(config.sitemapEnabled);
      }
    }
  } catch {
    // Fall back to defaults
  }

  if (!robotsIndexing) {
    return {
      rules: [
        {
          userAgent: '*',
          disallow: ['/'],
        },
      ],
      ...(sitemapEnabled ? { sitemap: `${siteUrl}/sitemap.xml` } : {}),
    };
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/login', '/register/student'],
        disallow: ['/dashboard/', '/api/', '/register/student/verify'],
      },
    ],
    ...(sitemapEnabled ? { sitemap: `${siteUrl}/sitemap.xml` } : {}),
  };
}
