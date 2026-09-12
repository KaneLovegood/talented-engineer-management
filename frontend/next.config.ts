import type { NextConfig } from 'next';

const defaultBackendUrl =
  process.env.NODE_ENV === 'production' ? 'http://backend:3000' : 'http://localhost:3000';

const backendUrl = (process.env.BACKEND_URL ?? defaultBackendUrl).replace(/\/$/, '');

const nextConfig: NextConfig = {
  output: 'standalone',
  turbopack: {
    root: __dirname,
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
