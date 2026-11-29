import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Volver a Ti", short_name: "Volver a Ti", lang: "es",
    description: "Bienestar femenino integral, por el Dr. Adam Arévalo.",
    start_url: "/hoy", scope: "/", display: "standalone", orientation: "portrait",
    background_color: "#fbf7f1", theme_color: "#6e1423",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
