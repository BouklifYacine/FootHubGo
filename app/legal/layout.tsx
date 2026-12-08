import type { ReactNode } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { LEGAL_LINKS, SiteFooter } from "@/components/landing/site-footer";

/** Legal pages (static): readable column, links between the three pages. */
export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="container mx-auto max-w-3xl px-4 py-10 md:py-16">
        <article
          className={[
            "text-base leading-relaxed",
            "[&_h1]:text-3xl [&_h1]:font-bold [&_h1]:tracking-tight md:[&_h1]:text-4xl",
            "[&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold",
            "[&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:font-semibold",
            "[&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6",
            "[&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-primary",
            "[&_mark]:rounded [&_mark]:bg-warning/20 [&_mark]:px-1 [&_mark]:text-foreground",
          ].join(" ")}
        >
          {children}
        </article>
        <nav aria-label="Pages légales" className="mt-12 border-t pt-6">
          <ul className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:gap-6">
            {LEGAL_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="hover:text-primary">
                  {link.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
      <SiteFooter />
    </>
  );
}
