import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'elavinfashionhub.com',
      },
      {
        protocol: 'https',
        hostname: '**.elavinfashionhub.com',
      },
    ],
  },
  experimental: {
    cpus: 4,
    staticGenerationMaxConcurrency: 4,
  },
  turbopack: {
    resolveAlias: {
      exceljs: 'exceljs/dist/exceljs.min.js',
    },
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        exceljs: 'exceljs/dist/exceljs.min.js',
      };
    } else {
      config.resolve.alias = {
        ...config.resolve.alias,
        exceljs: 'exceljs/dist/exceljs.min.js',
        '@aws-sdk/client-s3': false,
      };
    }
    return config;
  },
  async headers() {
    const baselineSecurityHeaders = [
      {
        key: 'X-Content-Type-Options',
        value: 'nosniff',
      },
      {
        key: 'X-Frame-Options',
        value: 'DENY',
      },
      {
        key: 'Referrer-Policy',
        value: 'strict-origin-when-cross-origin',
      },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=()',
      },
      {
        key: 'Strict-Transport-Security',
        value: 'max-age=63072000; includeSubDomains; preload',
      },
    ];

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

    const privateNoIndexHeaders = [
      {
        key: 'X-Robots-Tag',
        value: 'noindex, nofollow',
      },
      {
        key: 'Cache-Control',
        value: 'private, no-cache, must-revalidate',
      },
    ];

    const dynamicStorefrontNoStoreHeaders = [
      {
        key: 'Cache-Control',
        value: 'private, no-cache, no-store, must-revalidate, max-age=0',
      },
      {
        key: 'Pragma',
        value: 'no-cache',
      },
    ];

    return [
      {
        source: '/:path*',
        headers: baselineSecurityHeaders,
      },
      {
        source: '/',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/products',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/products/:path*',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/category/:path*',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/categories',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/collections',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/collections/:path*',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/new-arrivals',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/search',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/bag',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/track-order',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/orders',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/our-story',
        headers: dynamicStorefrontNoStoreHeaders,
      },
      {
        source: '/auth/:path*',
        headers: authSecurityHeaders,
      },
      {
        source: '/login',
        headers: authSecurityHeaders,
      },
      {
        source: '/register',
        headers: authSecurityHeaders,
      },
      {
        source: '/forgot-password',
        headers: authSecurityHeaders,
      },
      {
        source: '/reset-password',
        headers: authSecurityHeaders,
      },
      {
        source: '/verify-email',
        headers: authSecurityHeaders,
      },
      {
        source: '/admin/login',
        headers: authSecurityHeaders,
      },
      {
        source: '/admin/:path*',
        headers: privateNoIndexHeaders,
      },
      {
        source: '/account/:path*',
        headers: privateNoIndexHeaders,
      },
      {
        source: '/checkout/:path*',
        headers: privateNoIndexHeaders,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/category/kurti-sets',
        destination: '/category/kurta-sets',
        permanent: true,
      },
      {
        source: '/collections/kurti-sets',
        destination: '/collections/kurta-sets',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
