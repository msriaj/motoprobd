import type { MetadataRoute } from "next";
import { getSite } from "@/lib/cms";

/** "Add to home screen" details for phones. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const s = await getSite();
  return {
    name: s.name, short_name: s.name, description: s.seo.description,
    start_url: "/", display: "standalone", background_color: "#ffffff", theme_color: "#c40000",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
