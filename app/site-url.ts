/**
 * Public URL of the site (`NEXT_PUBLIC_URL`, else `BETTER_AUTH_URL`): base of the absolute links of the
 * metadata (Open Graph image), the sitemap and robots.txt. Read at build time for static pages.
 */
export const siteUrl = new URL(process.env.NEXT_PUBLIC_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000");
