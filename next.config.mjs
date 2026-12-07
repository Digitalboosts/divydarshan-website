// Content-Security-Policy for the site's pages. Only this site, Google Fonts, the image CDN
// still used by the reference pages, YouTube embeds and Razorpay Checkout are allowed. This blocks the
// third-party trackers left in the original pages (Google Tag Manager, Facebook Pixel,
// PostHog, MoEngage) and any request to another backend.
// youtube: false on the home pages, whose only YouTube video (the old site's, in a section
// hidden by divydarshan.css) is then not loaded at all.
const csp = ({ youtube = true } = {}) =>
  [
    "default-src 'self'",
    // React's development build needs eval() (call stacks in the dev overlay); production does not.
    `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"} https://checkout.razorpay.com${youtube ? " https://www.youtube.com https://s.ytimg.com" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://utsav-media.gumlet.io https://i.ytimg.com",
    "media-src 'self' blob: https://utsav-media.gumlet.io",
    "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com",
    `frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com${youtube ? " https://www.youtube.com https://www.youtube-nocookie.com" : ""}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // No idle "N" badge in dev: it sat on the mobile bottom bar's Home tab. Errors still show.
  devIndicators: false,
  poweredByHeader: false,

  // PGlite (local development database) loads its own WebAssembly; keep it out of the bundle.
  serverExternalPackages: ["@electric-sql/pglite"],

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
    };
  },

  // Puja and Bhet only for launch: Siddha Store, Panchang, Rashifal, Gyan, Blogs and
  // Festivals (in every language) go to the home page. Temporary, so not cached as permanent.
  async redirects() {
    const sections = "siddha-store|panchang|rashifal|gyan|blog|blogs|festivals";
    const langs = "hi|bn|gu|kn|ml|mr|ta|te";
    return [
      // There is no /en: the language menu's "English" goes to /en/<page>.
      { source: "/en", destination: "/", permanent: false },
      { source: "/en/:path*", destination: "/:path*", permanent: false },
      // The bottom bar's (switched-off) Siddha Store and Gyan tabs are shown as Daily Darshan
      // and Bookings (public/assets/theme/divydarshan.css): their links lead there.
      { source: "/siddha-store", destination: "/daily-darshan", permanent: false },
      { source: `/:lang(${langs})/siddha-store`, destination: "/daily-darshan?lang=:lang", permanent: false },
      { source: "/gyan", destination: "/user/bookings", permanent: false },
      { source: `/:lang(${langs})/gyan`, destination: "/user/bookings?lang=:lang", permanent: false },
      { source: `/:lang(${langs})/daily-darshan/:path*`, destination: "/daily-darshan/:path*?lang=:lang", permanent: false },
      // About Us and the policies are our own pages, one page in every language; the old site's
      // Vendor Terms and Compliance pages are gone.
      { source: `/:lang(${langs})/:page(about-us|terms-of-use|privacy-and-cookie-policy|refund-policy)`, destination: "/:page?lang=:lang", permanent: false },
      { source: `/:lang(${langs})?/:page(vendor-terms-policy|compliance-reports)`, destination: "/terms-of-use", permanent: false },
      { source: `/:section(${sections})/:path*`, destination: "/", permanent: false },
      { source: `/:lang(hi|bn|gu|kn|ml|mr|ta|te)/:section(${sections})/:path*`, destination: "/:lang", permanent: false },
      // Checkout and account pages are one page in every language: /hi/user/bookings -> /user/bookings?lang=hi.
      { source: "/:lang(hi|bn|gu|kn|ml|mr|ta|te)/puja/registration/:slug", destination: "/puja/registration/:slug?lang=:lang", permanent: false },
      { source: "/:lang(hi|bn|gu|kn|ml|mr|ta|te)/user/:path*", destination: "/user/:path*?lang=:lang", permanent: false },
    ];
  },

  async headers() {
    return [
      {
        source: "/:path((?!api/|_next/|_site/|assets/).*)",
        headers: [{ key: "Content-Security-Policy", value: csp() }],
      },
      {
        // The home pages, in every language (this one comes last, so it wins there).
        source: "/:lang(hi|bn|gu|kn|ml|mr|ta|te)?",
        headers: [{ key: "Content-Security-Policy", value: csp({ youtube: false }) }],
      },
      {
        // The original build's hashed JS/CSS/fonts never change.
        source: "/_site/static/immutable/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },

  // Pages are prerendered at build time; keep the raw HTML out of server bundles.
  outputFileTracingExcludes: { "*": ["./site/**/*"] },
  // The puja and bhet catalog read by the listing API (lib/listing.ts).
  outputFileTracingIncludes: {
    "/api/b/**": ["./data/catalog/**"],
    "/puja/registration/*": ["./data/catalog/booking.json"],
    "/api/v1/auth/otp/send": ["./lib/email-assets/**"],
  },
};

export default nextConfig;
