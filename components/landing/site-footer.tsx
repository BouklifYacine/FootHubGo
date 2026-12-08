import Link from "next/link";
import { BrandMark } from "@/components/app/brand-mark";

type FooterLink = { name: string; href: string };

const sections: Array<{ title: string; links: FooterLink[] }> = [
  {
    title: "Produit",
    links: [
      { name: "Fonctionnalités", href: "/#fonctionnalites" },
      { name: "FAQ", href: "/#faq" },
      { name: "J'ai un code d'invitation", href: "/join" },
    ],
  },
  {
    title: "Compte",
    links: [
      { name: "Connexion", href: "/sign-in" },
      { name: "Inscription", href: "/sign-up" },
    ],
  },
  {
    title: "Projet",
    links: [{ name: "GitHub", href: "https://github.com/BouklifYacine/FootHubGo" }],
  },
];

export const LEGAL_LINKS: FooterLink[] = [
  { name: "Mentions légales", href: "/legal/mentions-legales" },
  { name: "Conditions d'utilisation", href: "/legal/cgu" },
  { name: "Confidentialité", href: "/legal/confidentialite" },
];

/** Footer of the public pages (landing, legal pages). */
export function SiteFooter() {
  return (
    <footer className="py-20 md:py-32">
      <div className="container mx-auto px-4">
        <div className="flex w-full flex-col justify-between gap-10 lg:flex-row lg:items-start lg:text-left">
          <div className="flex w-full flex-col justify-between gap-6 lg:items-start">
            <Link href="/" className="flex items-center gap-2 lg:justify-start">
              <BrandMark size={32} />
              <span className="text-xl font-semibold">FootHubGo</span>
            </Link>
            <p className="max-w-sm text-sm text-muted-foreground">
              L&apos;appli gratuite pour gérer ton club de foot amateur : agenda, convocations, jour de match et chat.
            </p>
          </div>
          <div className="grid w-full gap-6 md:grid-cols-3 lg:gap-20">
            {sections.map((section) => (
              <div key={section.title}>
                <h2 className="mb-4 font-bold">{section.title}</h2>
                <ul className="space-y-3 text-sm text-muted-foreground">
                  {section.links.map((link) => (
                    <li key={link.href} className="font-medium hover:text-primary">
                      <Link href={link.href}>{link.name}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-8 flex flex-col justify-between gap-4 border-t py-8 text-xs font-medium text-muted-foreground md:flex-row md:items-center md:text-left">
          <p className="order-2 lg:order-1">© FootHubGo · projet personnel et gratuit</p>
          <ul className="order-1 flex flex-col gap-2 md:order-2 md:flex-row md:gap-6">
            {LEGAL_LINKS.map((link) => (
              <li key={link.href} className="hover:text-primary">
                <Link href={link.href}>{link.name}</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
