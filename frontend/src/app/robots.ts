import type { MetadataRoute } from 'next';

import { clientEnv } from '@/config/env';

const siteUrl = clientEnv.NEXT_PUBLIC_APP_URL;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/login', '/register/student'],
        disallow: ['/dashboard/', '/api/', '/register/student/verify'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
