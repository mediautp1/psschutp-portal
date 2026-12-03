import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Language files are loaded by lib/i18n/request.ts (Bahasa Melayu by default).
const withNextIntl = createNextIntlPlugin("./lib/i18n/request.ts");

const nextConfig: NextConfig = {
  // Cache Components is off on purpose: almost every page is personal to the
  // signed-in member, so it would add complexity for little gain.
  // See docs/DECISIONS.md (D-003).
  experimental: {
    serverActions: {
      // Profile photos are compressed in the browser first (usually < 250 KB), but
      // the server accepts up to 5 MB and checks again. 6 MB leaves room for the form.
      bodySizeLimit: "6mb",
    },
  },
  // Basic security headers (a full Content-Security-Policy comes in Phase 5).
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
      {
        // The service worker must never be cached, so updates reach phones.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
