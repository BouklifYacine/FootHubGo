import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const questions = [
  {
    question: "C'est vraiment gratuit ?",
    answer:
      "Oui. FootHubGo est un projet personnel, gratuit pour le club, les coachs et les joueurs, sans limite de joueurs ni de sections. Il n'y a aucune formule payante.",
  },
  {
    question: "Comment je commence ?",
    answer:
      "Crée ton compte, puis ton club et sa première section (par exemple « Seniors A ») : tu en deviens propriétaire et coach. Partage ensuite le lien d'invitation de la section à tes joueurs, par WhatsApp ou SMS : ils créent leur compte et rejoignent la section en un geste.",
  },
  {
    question: "Mes joueurs doivent-ils installer une application ?",
    answer:
      "Non, FootHubGo marche dans le navigateur, sur téléphone comme sur ordinateur. Ceux qui le veulent l'ajoutent à l'écran d'accueil pour l'ouvrir comme une appli et recevoir les notifications (sur iPhone, c'est obligatoire pour les notifications : iOS 16.4 ou plus).",
  },
  {
    question: "Qu'est-ce que je peux faire avec ?",
    answer:
      "L'agenda (matchs, entraînements qui se répètent chaque semaine, événements du club), les convocations avec les dispos des joueurs, le jour de match (score, stats, temps de jeu, homme du match, covoiturage pour les matchs à l'extérieur), les sondages, le suivi des blessures et le chat en temps réel (club, section, messages privés et groupes).",
  },
  {
    question: "Mon club a plusieurs équipes, ça marche ?",
    answer:
      "Oui : un club regroupe plusieurs sections (Seniors, Vétérans, Loisir…), chacune avec ses coachs, son agenda et son salon. Un membre peut être coach dans une section et joueur dans une autre.",
  },
  {
    question: "Qui voit les blessures ?",
    answer:
      "Le joueur et ceux qui gèrent sa section (coachs, administrateurs du club). Les coéquipiers voient seulement qu'il est blessé, sans détail.",
  },
];

export function Faq() {
  return (
    <div className="pb-20">
      <div className="container mx-auto px-4">
        <div className="max-w-3xl mx-auto">
          <h2 className="py-8 text-center text-4xl md:text-6xl font-bold tracking-wide bg-linear-to-r from-purple-500 to-blue-500 bg-clip-text text-transparent">
            FAQ
          </h2>

          <div className="space-y-6">
            {questions.map(({ question, answer }, index) => (
              <div
                key={question}
                className="backdrop-blur-xs rounded-3xl md:rounded-2xl p-4 dark:shadow-blue-500 shadow-md shadow-blue-500"
              >
                <Accordion type="single" collapsible className="w-full">
                  <AccordionItem value={`item-${index}`} className="border-b-0">
                    <AccordionTrigger className="text-lg md:text-xl p-1 md:p-2">
                      {question}
                    </AccordionTrigger>
                    <AccordionContent className="text-sm md:text-base px-1 md:px-2">
                      {answer}
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
