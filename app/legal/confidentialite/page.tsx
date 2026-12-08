import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description: "Quelles données FootHubGo utilise, pourquoi, combien de temps, et comment exercer tes droits.",
  alternates: { canonical: "/legal/confidentialite" },
};

/* Template: every <mark> is a detail the owner of the instance must fill in before going live. */
export default function PrivacyPage() {
  return (
    <>
      <h1>Politique de confidentialité</h1>
      <p className="text-sm text-muted-foreground">Dernière mise à jour : <mark>[À COMPLÉTER : date]</mark></p>

      <p>
        FootHubGo est un projet personnel et gratuit pour gérer un club de foot amateur. Cette page explique, sans
        jargon, quelles données sont utilisées, pourquoi, qui les voit, combien de temps elles sont gardées et
        comment exercer tes droits (Règlement général sur la protection des données, RGPD).
      </p>

      <h2>Qui est responsable de tes données ?</h2>
      <p>
        Le responsable du traitement est <mark>[À COMPLÉTER : prénom et nom de l&apos;éditeur]</mark>, joignable à{" "}
        <mark>[À COMPLÉTER : adresse email de contact]</mark> (voir les{" "}
        <Link href="/legal/mentions-legales">mentions légales</Link>). Il n&apos;y a ni publicité ni revente de
        données.
      </p>

      <h2>Quelles données, et pourquoi ?</h2>
      <h3>Ton compte</h3>
      <ul>
        <li>Pseudo, adresse email, mot de passe (stocké chiffré, jamais lisible), photo de profil si tu en ajoutes une.</li>
        <li>
          Si tu te connectes avec Google ou GitHub : ton nom, ton email et ta photo transmis par ce service.
        </li>
        <li>
          Sessions de connexion : adresse IP et type de navigateur, pour te garder connecté et protéger ton compte
          (blocage après trop de mots de passe faux).
        </li>
      </ul>

      <h3>La vie du club</h3>
      <ul>
        <li>Ton club, tes sections et ton rôle (propriétaire, administrateur, coach, joueur), tes demandes d&apos;adhésion.</li>
        <li>
          Agenda : tes réponses aux convocations (« Je suis dispo / Pas dispo ») et aux entraînements, ta place en
          covoiturage ou ta voiture (lieu et heure de départ).
        </li>
        <li>Statistiques : buts, passes décisives, notes, temps de jeu, votes pour l&apos;homme du match (secrets jusqu&apos;à la fin du vote).</li>
        <li>Sondages : tes votes.</li>
        <li>
          Messages du chat (salon du club, de la section, messages privés et groupes) : visibles des seuls
          participants de la conversation.
        </li>
        <li>Notifications reçues dans l&apos;application.</li>
      </ul>

      <h3>Blessures (données de santé)</h3>
      <p>
        Une blessure (type, description facultative, dates) est une donnée de santé. Elle n&apos;est enregistrée
        que si tu la déclares toi-même, dans un seul but : que ton coach sache quand tu seras de retour pour
        organiser l&apos;équipe et les convocations.
      </p>
      <ul>
        <li>
          Les détails ne sont visibles que de toi et de ceux qui gèrent ta section (coachs, propriétaire et
          administrateurs du club).
        </li>
        <li>Tes coéquipiers voient seulement que tu es blessé, sans aucun détail.</li>
        <li>
          Tu peux modifier tes blessures et supprimer une blessure en cours depuis la page « Blessures ». Pour
          effacer l&apos;historique, écris à l&apos;adresse de contact ou supprime ton compte.
        </li>
      </ul>
      <p>
        Ces données reposent sur ton consentement explicite : tu choisis de les saisir, et tu peux les retirer
        quand tu veux. Ne mets dans la description que ce qui est utile à ton coach.
      </p>

      <h3>Notifications push</h3>
      <p>
        Si tu actives les notifications sur un appareil, FootHubGo garde l&apos;adresse d&apos;envoi fournie par ton
        navigateur, ses clés de chiffrement, le nom de l&apos;appareil (par exemple « Chrome · Android ») et la date
        de dernière utilisation. Le contenu des notifications passe par le service de ton navigateur (Google,
        Mozilla, Apple ou Microsoft). Tu peux les couper à tout moment dans les paramètres ou ton navigateur.
      </p>

      <h3>Emails</h3>
      <p>
        Les emails (code de réinitialisation du mot de passe, changement d&apos;email, rappels d&apos;événements)
        sont envoyés par le service Resend, qui reçoit ton adresse email et le contenu du message. Les rappels se
        coupent en un clic depuis l&apos;email ou dans les paramètres.
      </p>

      <h3>Fichiers</h3>
      <p>
        Les photos de profil et logos de club sont stockés chez un fournisseur de stockage compatible S3 (
        <mark>[À COMPLÉTER : fournisseur et pays]</mark>).
      </p>

      <h3>Paiement (facultatif)</h3>
      <p>
        FootHubGo est gratuit. Le code contient une démonstration technique de paiement par Stripe, désactivée
        par défaut et utilisée uniquement en mode test. Si elle était activée, les données de paiement seraient
        saisies chez Stripe et jamais stockées par FootHubGo.
      </p>

      <h2>Sur quelle base ?</h2>
      <ul>
        <li>
          L&apos;exécution du service que tu as demandé (article 6.1.b du RGPD) : compte, club, agenda,
          convocations, statistiques, chat, emails indispensables (mot de passe, changement d&apos;email).
        </li>
        <li>Ton consentement (articles 6.1.a et 9.2.a) : blessures, notifications push, rappels par email.</li>
        <li>
          L&apos;intérêt légitime (article 6.1.f) : sécurité du service (sessions, limitation des tentatives,
          journaux techniques sans données personnelles).
        </li>
      </ul>

      <h2>Qui y a accès ?</h2>
      <ul>
        <li>Les membres de ton club, selon leur rôle (par exemple : seuls les coachs voient les réponses de toute la section).</li>
        <li>L&apos;éditeur, uniquement pour faire fonctionner et sécuriser le service.</li>
        <li>
          Les prestataires techniques, chacun pour sa partie : hébergement (<mark>[À COMPLÉTER : hébergeur]</mark>
          ), stockage des fichiers, Resend (emails), services push des navigateurs, Google ou GitHub si tu les
          utilises pour te connecter, Stripe seulement si le paiement de démonstration est activé.
        </li>
      </ul>
      <p>
        Certains de ces prestataires peuvent traiter des données hors de l&apos;Union européenne ; ils le font alors
        avec les garanties prévues par le RGPD (clauses contractuelles types ou décision d&apos;adéquation).{" "}
        <mark>[À COMPLÉTER : vérifier pour chaque prestataire]</mark>
      </p>

      <h2>Combien de temps ?</h2>
      <ul>
        <li>
          Tant que ton compte existe. Quand tu le supprimes (Paramètres), ton profil et les données qui te sont
          rattachées (réponses, statistiques, blessures, votes, appareils push, notifications) sont supprimés ; tes
          messages restent dans les conversations mais ne sont plus liés à ton nom.
        </li>
        <li>Quitter un club ou une section retire ton accès à ses données.</li>
        <li>
          Sessions : elles expirent automatiquement et sont toutes supprimées quand tu changes ton mot de passe ou
          ton email (avec les appareils abonnés aux notifications push).
        </li>
        <li>Un appareil push que le navigateur déclare expiré est supprimé au premier envoi raté.</li>
        <li>
          Sauvegardes de la base : <mark>[À COMPLÉTER : durée de conservation des sauvegardes]</mark>.
        </li>
      </ul>

      <h2>Cookies et stockage sur ton appareil</h2>
      <p>FootHubGo n&apos;utilise aucun cookie de mesure d&apos;audience ni de publicité, et aucun traceur. Seuls :</p>
      <ul>
        <li>le cookie de session, pour te garder connecté ;</li>
        <li>le cookie de la section active (la section que tu as choisie dans le sélecteur) ;</li>
        <li>
          le stockage local du navigateur pour des préférences de cet appareil (thème clair ou sombre, carte des
          notifications masquée, notifications activées ici).
        </li>
      </ul>
      <p>Ils sont indispensables au service : aucun bandeau de consentement n&apos;est donc nécessaire.</p>

      <h2>Tes droits</h2>
      <p>
        Tu peux accéder à tes données, les rectifier, les effacer, en demander une copie (portabilité),
        t&apos;opposer à un traitement ou le limiter, et retirer ton consentement à tout moment. La plupart se font
        directement dans l&apos;application (Paramètres : nom, email, photo, notifications, suppression du compte ;
        page « Blessures »). Pour le reste, écris à <mark>[À COMPLÉTER : adresse email de contact]</mark> : réponse
        sous un mois.
      </p>
      <p>
        Si tu estimes que tes droits ne sont pas respectés, tu peux adresser une réclamation à la CNIL (
        <a href="https://www.cnil.fr/fr/plaintes" rel="noopener noreferrer">
          cnil.fr
        </a>
        ).
      </p>

      <h2>Âge minimum</h2>
      <p>
        FootHubGo s&apos;adresse aux clubs de foot adultes. Il faut avoir au moins 15 ans pour créer un compte (âge du
        consentement numérique en France).
      </p>
    </>
  );
}
