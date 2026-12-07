import type { NextConfig } from 'next';

const defaultBackendUrl =
  process.env.NODE_ENV === 'production' ? 'http://backend:3000' : 'http://localhost:3000';

const backendUrl = (process.env.BACKEND_URL ?? defaultBackendUrl).replace(/\/$/, '');

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  turbopack: {
    root: process.cwd(),
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        destination: `${backendUrl}/api/:path*`,
        source: '/api/:path*',
      },
    ];
  },
};

export default nextConfig;
