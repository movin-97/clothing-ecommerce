import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
  experimental: {
    cpus: 4,
    staticGenerationMaxConcurrency: 4,
  },
  async headers() {
    const authSecurityHeaders = [
      {
        key: 'Cache-Control',
        value: 'private, no-cache, no-store, must-revalidate, max-age=0',
      },
      {
        key: 'Pragma',
        value: 'no-cache',
      },
      {
        key: 'Referrer-Policy',
        value: 'no-referrer',
      },
      {
        key: 'X-Robots-Tag',
        value: 'noindex, nofollow',
      },
    ];

    return [
      {
        source: '/auth/:path*',
        headers: authSecurityHeaders,
      },
    ];
  },
};

export default nextConfig;
