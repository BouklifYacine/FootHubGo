import type { MetadataRoute } from "next";
import { siteUrl } from "./site-url";

// Built per request: the Docker image is built once, the public URL is set where it runs.
export const dynamic = "force-dynamic";

/** robots.txt: the public pages only; the signed-in app, the API and invite links stay out of search. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app", "/api", "/dashboard", "/join"] },
    sitemap: new URL("/sitemap.xml", siteUrl).href,
  };
}
