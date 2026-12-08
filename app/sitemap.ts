import type { MetadataRoute } from "next";
import { siteUrl } from "./site-url";

// Built per request: the Docker image is built once, the public URL is set where it runs.
export const dynamic = "force-dynamic";

const PAGES = [
  { path: "/", priority: 1 },
  { path: "/sign-up", priority: 0.8 },
  { path: "/sign-in", priority: 0.5 },
  { path: "/legal/mentions-legales", priority: 0.2 },
  { path: "/legal/cgu", priority: 0.2 },
  { path: "/legal/confidentialite", priority: 0.2 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(({ path, priority }) => ({ url: new URL(path, siteUrl).href, priority }));
}
