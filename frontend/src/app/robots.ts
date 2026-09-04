import type { MetadataRoute } from 'next';

const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://kstn.fit.iuh.edu.vn';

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
