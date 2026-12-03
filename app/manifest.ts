import type { MetadataRoute } from "next";

// Lets members "Add to Home Screen" so the portal opens like an app.
// (iPhone needs this for push notifications too.)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Portal PSSCHUTP",
    short_name: "PSSCHUTP",
    description: "Portal ahli Persatuan Seni Silat Cekak Hanafi UTP",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FAFAF9",
    theme_color: "#7A1F2B",
    lang: "ms",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512?maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
