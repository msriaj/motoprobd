import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** "Add to home screen" details for phones. Fixed at build time (no database needed). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.name, short_name: SITE.name, description: "Motorcycle parts, helmets and accessories in Uttara, Dhaka. Delivery all over Bangladesh.",
    start_url: "/", display: "standalone", background_color: "#ffffff", theme_color: "#c40000",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
