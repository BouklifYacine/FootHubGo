import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Mentions légales",
  description: "Éditeur, hébergeur et contact de FootHubGo.",
  alternates: { canonical: "/legal/mentions-legales" },
};

/* Template: every <mark> is a detail the owner of the instance must fill in before going live. */
export default function LegalNoticePage() {
  return (
    <>
      <h1>Mentions légales</h1>
      <p className="text-sm text-muted-foreground">Dernière mise à jour : <mark>[À COMPLÉTER : date]</mark></p>

      <h2>Éditeur du site</h2>
      <p>
        FootHubGo est un projet personnel et gratuit, édité par un particulier, sans but commercial :
      </p>
      <ul>
        <li>
          Nom : <mark>[À COMPLÉTER : prénom et nom]</mark>
        </li>
        <li>
          Adresse : <mark>[À COMPLÉTER : adresse postale, ou la mention « communiquée à l&apos;hébergeur » si tu
          choisis de rester anonyme comme la loi le permet aux particuliers]</mark>
        </li>
        <li>
          Contact : <mark>[À COMPLÉTER : adresse email de contact]</mark>
        </li>
        <li>
          Directeur de la publication : <mark>[À COMPLÉTER : prénom et nom]</mark>
        </li>
      </ul>

      <h2>Hébergement</h2>
      <ul>
        <li>
          Application et base de données : <mark>[À COMPLÉTER : nom de l&apos;hébergeur, adresse, téléphone]</mark>
        </li>
        <li>
          Fichiers envoyés (photos de profil, logos) : <mark>[À COMPLÉTER : fournisseur de stockage S3 et pays
          d&apos;hébergement]</mark>
        </li>
      </ul>

      <h2>Contenus publiés par les utilisateurs</h2>
      <p>
        Les messages, sondages, noms de clubs et de sections, photos et autres contenus sont publiés par les membres
        des clubs, sous leur responsabilité. Pour signaler un contenu illicite, écris à l&apos;adresse de contact
        ci-dessus en indiquant où il se trouve : il sera retiré rapidement s&apos;il est manifestement illicite.
      </p>

      <h2>Propriété intellectuelle</h2>
      <p>
        Le code de FootHubGo est disponible sur{" "}
        <a href="https://github.com/BouklifYacine/FootHubGo" rel="noopener noreferrer">
          GitHub
        </a>{" "}
        sous licence MIT. Les noms et logos des clubs appartiennent à leurs propriétaires.
      </p>

      <h2>Données personnelles</h2>
      <p>
        La façon dont tes données sont utilisées et tes droits sont décrits dans la{" "}
        <Link href="/legal/confidentialite">politique de confidentialité</Link>. Les règles d&apos;utilisation du
        service sont dans les <Link href="/legal/cgu">conditions d&apos;utilisation</Link>.
      </p>
    </>
  );
}
