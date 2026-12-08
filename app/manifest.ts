import type { MetadataRoute } from "next";

/** Web app manifest (served at /manifest.webmanifest): installable app opening on the home. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app",
    name: "FootHubGo : ton club de foot",
    short_name: "FootHubGo",
    description: "Matchs, entraînements, convocations et messages de ton club de foot amateur.",
    lang: "fr",
    dir: "ltr",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    // Phones turn freely (tablets, landscape keyboards); the layout is responsive.
    orientation: "any",
    // --background of the dark theme (app/globals.css): the splash screen and the title bar read well
    // in both themes and the green icon stands out. The theme-color metas of the root layout still
    // follow the light / dark preference once the page is loaded.
    background_color: "#09090b",
    theme_color: "#09090b",
    categories: ["sports", "social"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Agenda", url: "/app/events", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Messages", url: "/app/chat", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
