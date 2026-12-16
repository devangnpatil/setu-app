import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/home",
    name: "Setu",
    short_name: "Setu",
    description: "A thoughtful place to share and connect.",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    background_color: "#faf7f3",
    theme_color: "#c2410c",
    icons: [
      {
        src: "/icons/setu-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/setu-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/setu-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
