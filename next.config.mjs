// Backend for /api/* calls made by the site's JavaScript (same as serve.py did).
const API_ORIGIN = process.env.API_ORIGIN || "https://utsavapp.in";

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,

  // Same image settings as the original build, so every /_next/image?url=..&w=..&q=..
  // URL in the pages is served by Next.js's own image optimizer.
  images: {
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    qualities: [45, 50, 60, 75, 100],
    remotePatterns: [{ protocol: "https", hostname: "utsav-media.gumlet.io" }],
  },

  async rewrites() {
    return {
      // Link prefetches (RSC requests) get an empty answer: see app/rsc-prefetch/route.js.
      beforeFiles: [
        {
          source: "/:path((?!api/|_next/|_site/|assets/).*)",
          has: [{ type: "header", key: "rsc", value: "1" }],
          destination: "/rsc-prefetch",
        },
      ],
      afterFiles: [{ source: "/api/:path*", destination: `${API_ORIGIN}/api/:path*` }],
    };
  },

  async headers() {
    return [
      {
        // The original build's hashed JS/CSS/fonts never change.
        source: "/_site/static/immutable/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },

  // Pages are prerendered at build time; keep the raw HTML out of server bundles.
  outputFileTracingExcludes: { "*": ["./site/**/*"] },
};

export default nextConfig;
