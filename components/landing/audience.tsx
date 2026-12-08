import { ClipboardList, Shield, Users } from "lucide-react";

const highlights = [
  {
    Icon: ClipboardList,
    title: "Pour le coach",
    text: "Tu planifies matchs et entraînements, tu convoques en un geste et tu vois qui est dispo sans relancer tout le monde. Après le match : score, stats et temps de jeu.",
  },
  {
    Icon: Users,
    title: "Pour les joueurs",
    text: "Tu réponds « Je suis dispo » ou « Pas dispo », tu reçois les rappels sur ton téléphone, tu votes pour l'homme du match, tu trouves une place en covoiturage et tu suis tes stats.",
  },
  {
    Icon: Shield,
    title: "Pour le club",
    text: "Un club, plusieurs sections (Seniors, Vétérans, Loisir…), chacune avec ses coachs, son agenda et son salon de discussion. Les joueurs rejoignent leur section avec un lien d'invitation.",
  },
];

/** Who the app is for (neutral content: no club logos, no testimonials). */
export function Audience() {
  return (
    <section className="py-20 md:py-32">
      <div className="container mx-auto px-4">
        <h2 className="mx-auto max-w-3xl text-center text-2xl font-bold text-pretty lg:text-4xl">
          Pensé pour le football amateur
        </h2>
        <div className="mx-auto mt-10 grid max-w-5xl gap-6 md:mt-16 md:grid-cols-3">
          {highlights.map(({ Icon, title, text }) => (
            <div key={title} className="rounded-2xl border p-6 shadow-sm">
              <Icon className="size-8 text-purple-500" aria-hidden />
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
