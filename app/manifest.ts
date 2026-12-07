import type { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/lib/site-config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Friendship Wrapped 2026 · LAUMSA",
    short_name: "Wrapped",
    description:
      "Nominate the friends who made your year, then get a personal Friendship Wrapped.",
    start_url: "/",
    display: "standalone",
    background_color: "#fff8f7",
    theme_color: "#642534",
    icons: [
      {
        src: SITE_CONFIG.brand.logo,
        sizes: "any",
        type: "image/webp",
      },
      {
        src: "/brand/laumsa-icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/brand/laumsa-icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
