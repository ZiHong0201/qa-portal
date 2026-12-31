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
  /** Later forms that revise it. Their page names the form its chapter is from. */
  alsoFor?: string[];
  /** Other forms that teach it as a topic of their own, with their own chapter. */
  alsoIn?: { grade: string; chapter: string; topicCode: string }[];
  subject: string;
  chapter: string;
  topicCode: string;
  /** The page that plays it. It takes ?embed and ?lang=en|ms|zh. */
  file: string;
  thumbnail: string;
};

export const OWN_SIMULATIONS: OwnSimulation[] = [
  {
    id: "fire-extinguisher",
    title: "Fire extinguisher lab",
    description: "Pick a fire and an extinguisher, then pull, aim, squeeze and sweep. See which ones work on each class of fire.",
    grade: "Form 4",
    subject: "Science",
    chapter: "Chapter 1: Safety Measures in the Laboratory",
    topicCode: "1.3",
    // The 2027 syllabus, which Form 1 follows from 2027.
    alsoIn: [{ grade: "Form 1", chapter: "Chapter 1: Introduction to Science", topicCode: "1.2" }],
    file: "/simulations/fire-extinguisher.html",
    thumbnail: "/simulations/fire-extinguisher.webp",
  },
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
  {
    id: "motion-graphs",
    title: "Linear motion graphs",
    description: "Put a car or a plane in real situations and see the displacement, velocity and acceleration graphs.",
    grade: "Form 4",
    alsoFor: ["Form 5"],
    subject: "Physics",
    chapter: "Chapter 2: Force and Motion I",
    topicCode: "2.2",
    file: "/simulations/motion-graphs.html",
    thumbnail: "/simulations/motion-graphs.webp",
  },
  {
    id: "circle-to-sine",
    title: "Circle to sine graph",
    description: "Turn a point round a circle and watch it draw a sine graph. One full turn is one period.",
    grade: "Form 4",
    alsoFor: ["Form 5"],
    subject: "Physics",
    chapter: "Chapter 5: Waves",
    topicCode: "5.1",
    file: "/simulations/circle-to-sine.html",
    thumbnail: "/simulations/circle-to-sine.webp",
  },
];

/**
 * The ones a student may open: their grade's, any their grade teaches under a
 * chapter of its own, and any a later form revises, in one of their subjects. A Form 5 student sees "Form 4 Chapter 5: Waves", as
 * their own Chapter 5 is another one.
 */
export function ownSimulationsFor(grade: string | null | undefined, subjects: string[]): OwnSimulation[] {
  if (!grade) return [];
  return OWN_SIMULATIONS.filter((s) => subjects.includes(s.subject)).flatMap((s) => {
    if (s.grade === grade) return [s];
    const own = s.alsoIn?.find((a) => a.grade === grade);
    if (own) return [{ ...s, ...own }];
    return s.alsoFor?.includes(grade) ? [{ ...s, chapter: `${s.grade} ${s.chapter}` }] : [];
  });
}
