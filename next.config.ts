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
