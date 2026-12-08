import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Conditions d'utilisation",
  description: "Les règles d'utilisation de FootHubGo, l'appli gratuite des clubs de foot amateur.",
  alternates: { canonical: "/legal/cgu" },
};

/* Template: every <mark> is a detail the owner of the instance must fill in before going live. */
export default function TermsPage() {
  return (
    <>
      <h1>Conditions d&apos;utilisation</h1>
      <p className="text-sm text-muted-foreground">Dernière mise à jour : <mark>[À COMPLÉTER : date]</mark></p>

      <h2>1. Le service</h2>
      <p>
        FootHubGo aide les clubs de foot amateur à s&apos;organiser : agenda, convocations, réponses des joueurs,
        jour de match (score, statistiques, temps de jeu, homme du match, covoiturage), sondages, blessures et chat.
        C&apos;est un projet personnel, édité par un particulier (voir les{" "}
        <Link href="/legal/mentions-legales">mentions légales</Link>), et il est <strong>gratuit</strong> : aucune
        formule payante, aucune publicité.
      </p>
      <p>En créant un compte, tu acceptes ces conditions. Si tu n&apos;es pas d&apos;accord, n&apos;utilise pas le service.</p>

      <h2>2. Ton compte</h2>
      <ul>
        <li>Il faut avoir au moins 15 ans et donner une adresse email valide.</li>
        <li>
          Ton compte est personnel : garde ton mot de passe pour toi. Si tu penses qu&apos;il est connu de quelqu&apos;un
          d&apos;autre, change-le (toutes tes sessions sont alors fermées).
        </li>
        <li>Tu peux supprimer ton compte à tout moment depuis les paramètres.</li>
      </ul>

      <h2>3. Clubs, sections et rôles</h2>
      <ul>
        <li>
          La personne qui crée un club en devient propriétaire. Elle peut nommer des administrateurs et des coachs,
          et transférer la propriété à un autre membre.
        </li>
        <li>
          Les propriétaires, administrateurs et coachs voient et gèrent les données de leur club ou de leur section
          (effectif, réponses aux convocations, statistiques, blessures des joueurs de la section) : ils
          s&apos;engagent à les utiliser seulement pour la vie du club.
        </li>
        <li>On rejoint une section avec son lien d&apos;invitation ou par une demande d&apos;adhésion acceptée.</li>
      </ul>

      <h2>4. Ce que tu publies</h2>
      <p>
        Tu restes responsable de tes messages, sondages, photos et autres contenus. Sont interdits : les propos
        injurieux, haineux, discriminatoires ou harcelants, les contenus illicites, l&apos;usurpation d&apos;identité,
        le spam, et la publication d&apos;informations personnelles sur quelqu&apos;un sans son accord. Tu peux bloquer
        un membre dans les messages privés.
      </p>

      <h2>5. Utilisation correcte</h2>
      <p>
        Ne cherche pas à accéder aux données d&apos;un autre club, à contourner les limites du service (nombre
        d&apos;envois, de tentatives) ou à le perturber. Une faille de sécurité se signale à{" "}
        <mark>[À COMPLÉTER : adresse email de contact]</mark> ou sur{" "}
        <a href="https://github.com/BouklifYacine/FootHubGo" rel="noopener noreferrer">
          GitHub
        </a>
        , sans l&apos;exploiter.
      </p>
      <p>
        En cas de manquement, l&apos;éditeur peut retirer un contenu, suspendre ou supprimer un compte, en
        prévenant la personne quand c&apos;est possible.
      </p>

      <h2>6. Disponibilité</h2>
      <p>
        Le service est fourni gratuitement, « en l&apos;état », par une seule personne sur son temps libre. Il peut
        être interrompu (maintenance, panne), évoluer ou fermer. En cas de fermeture définitive, les utilisateurs
        seront prévenus au moins <mark>[À COMPLÉTER : délai, par exemple 30 jours]</mark> à l&apos;avance pour
        récupérer leurs données. Garde une copie de ce qui est important pour toi : FootHubGo n&apos;est pas un
        outil d&apos;archivage.
      </p>

      <h2>7. Responsabilité</h2>
      <p>
        FootHubGo est un outil d&apos;organisation : les horaires, convocations, covoiturages et informations de
        santé sont saisis par les membres, sous leur responsabilité. Le covoiturage s&apos;organise entre membres
        du club, sans intervention de FootHubGo, qui n&apos;est ni transporteur ni assureur. Une information de
        blessure ne remplace jamais l&apos;avis d&apos;un médecin.
      </p>

      <h2>8. Données personnelles</h2>
      <p>
        Tout est expliqué dans la <Link href="/legal/confidentialite">politique de confidentialité</Link>.
      </p>

      <h2>9. Modifications et droit applicable</h2>
      <p>
        Ces conditions peuvent changer : la date en haut de la page est alors mise à jour, et un changement
        important est annoncé dans l&apos;application. Elles sont soumises au droit français. En cas de désaccord,
        écris d&apos;abord à <mark>[À COMPLÉTER : adresse email de contact]</mark> pour trouver une solution amiable.
      </p>
    </>
  );
}
