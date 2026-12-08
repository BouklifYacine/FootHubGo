import {
  BarChart3,
  BellRing,
  CalendarDays,
  Car,
  ClipboardCheck,
  HeartPulse,
  Layers,
  MessagesSquare,
  Timer,
  Trophy,
  Vote,
  type LucideIcon,
} from "lucide-react";

type Feature = { Icon: LucideIcon; name: string; description: string };

/** Only what the app really does today (keep in sync with CHANGELOG.md). */
const features: Feature[] = [
  {
    Icon: CalendarDays,
    name: "Agenda de la section",
    description:
      "Matchs, entraînements et événements du club dans une liste par semaine ou un calendrier. Un entraînement peut se répéter chaque semaine, rappel la veille.",
  },
  {
    Icon: ClipboardCheck,
    name: "Convocations et dispos",
    description:
      "Tu convoques tes joueurs pour un match, ils répondent « Je suis dispo » ou « Pas dispo » (modifiable jusqu'à 3 h avant) et tu vois qui sera là d'un coup d'œil.",
  },
  {
    Icon: Layers,
    name: "Plusieurs sections",
    description:
      "Seniors, Vétérans, Loisir… dans un même club. Chacun passe d'une section à l'autre en un geste, avec des rôles clairs : propriétaire, administrateurs, coachs, joueurs.",
  },
  {
    Icon: Timer,
    name: "Temps de jeu",
    description:
      "Après le match, le coach saisit les minutes de tous les joueurs présents d'un coup : titulaire, entré, pas joué. Le total de la saison suit chaque joueur.",
  },
  {
    Icon: Trophy,
    name: "Homme du match",
    description:
      "Les joueurs présents et le coach votent pendant 48 h. Les résultats restent secrets jusqu'à la fin du vote, puis le gagnant s'affiche sur le match et dans les stats.",
  },
  {
    Icon: Car,
    name: "Covoiturage",
    description:
      "Pour les matchs à l'extérieur : un conducteur propose sa voiture, ses coéquipiers réservent une place. Jamais plus de passagers que de places.",
  },
  {
    Icon: BarChart3,
    name: "Statistiques",
    description:
      "Score, buts, passes décisives, notes, clean sheets et temps de jeu : les stats de chaque joueur et de l'équipe sur la saison.",
  },
  {
    Icon: MessagesSquare,
    name: "Chat en temps réel",
    description:
      "Un salon pour tout le club, un par section, des messages privés et des groupes. Tu épingles tes conversations importantes et tu vois quand ton message est lu.",
  },
  {
    Icon: Vote,
    name: "Sondages",
    description: "Le coach pose une question à la section (horaire, maillot, repas d'après-match…) et chacun vote.",
  },
  {
    Icon: HeartPulse,
    name: "Blessures",
    description:
      "Le joueur déclare sa blessure et sa date de retour. Seuls lui et ceux qui gèrent sa section voient les détails ; les coéquipiers voient seulement qu'il est blessé.",
  },
  {
    Icon: BellRing,
    name: "Notifications et appli",
    description:
      "Convocations, rappels, covoiturage et messages en notification sur ton téléphone. FootHubGo s'installe sur l'écran d'accueil comme une appli, sans passer par un store.",
  },
];

export function FeaturesBento() {
  return (
    <div className="container mx-auto px-4 py-12 md:py-20">
      <h2 className="mx-auto max-w-3xl text-center text-2xl font-bold text-pretty lg:text-4xl">
        Tout ce qu&apos;il faut pour la saison
      </h2>
      <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
        Gratuit, sans limite de joueurs ni de sections.
      </p>
      <ul className="mx-auto mt-10 grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-3 md:mt-14">
        {features.map(({ Icon, name, description }) => (
          <li key={name} className="rounded-2xl border bg-card p-5 shadow-sm">
            <Icon className="size-7 text-purple-500" aria-hidden />
            <h3 className="mt-3 text-lg font-semibold">{name}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
