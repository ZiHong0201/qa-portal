// Simulations made for this portal, one self-contained page each in
// public/simulations. Listed here rather than in the database, and shown
// whatever SIMULATIONS_ON says: that switch is about PhET's licence.
// Kept free of server-only imports, like lib/simulations.

export type OwnSimulation = {
  /** Its address: /dashboard/simulations/<id>. Never one a saved simulation could have. */
  id: string;
  title: string;
  description: string;
  grade: string;
  subject: string;
  chapter: string;
  topicCode: string;
  /** The page that plays it. It takes ?embed and ?lang=en|ms|zh. */
  file: string;
  thumbnail: string;
};

export const OWN_SIMULATIONS: OwnSimulation[] = [
  {
    id: "neutralisation",
    title: "Neutralisation lab",
    description: "Add acid to an alkali until the indicator changes colour, then find the average volume used.",
    grade: "Form 2",
    subject: "Science",
    chapter: "Chapter 6: Acid and Alkali",
    topicCode: "6.2",
    file: "/simulations/neutralisation.html",
    thumbnail: "/simulations/neutralisation.webp",
  },
];

/** The ones a student may open: their grade, in one of their subjects - the same rule as question sets. */
export function ownSimulationsFor(grade: string | null | undefined, subjects: string[]): OwnSimulation[] {
  return OWN_SIMULATIONS.filter((s) => s.grade === grade && subjects.includes(s.subject));
}
