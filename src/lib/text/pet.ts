// Everything the study pet says. English only, for every student whatever
// language they read the rest of the portal in - the pet is written for
// secondary students, so its voice is a little dry rather than babyish.

import { SNACKS_A_DAY, type ClothesKind, type PetItem } from "@/lib/pet-house";
import { EVOLVE_GROWTH, PETS_IN_ALL, PETS_PER_ELEMENT } from "@/lib/pet-collection";
import type { PetRefusal } from "@/lib/pet-house.server";
import { DAILY_GROWTH_CAP, HATCH_GROWTH, type Element, type Mood, type Status } from "@/lib/study-pet";

export const petText = {
  title: "Pet",
  alt: "Your pet",

  elements: {
    earth: { name: "Earth" },
    water: { name: "Water" },
    fire: { name: "Fire" },
    electricity: { name: "Electricity" },
    gravity: { name: "Gravity" },
  } satisfies Record<Element, { name: string }>,

  // Picking an egg.
  pickTitle: "Pick your egg",
  pickIntro:
    "Your pet grows every time you get a question right. Choose its element - this is for keeps.",
  pickConfirm: (element: string) => `Choose the ${element} egg`,
  pickWarning: "You can't change this later.",
  picking: "Choosing…",
  pickPrompt: "Pick an egg to start",

  // The egg, before hatching.
  eggTitle: (element: string) => `Your ${element} egg`,
  eggToHatch: (n: number) =>
    `${n} more correct answer${n === 1 ? "" : "s"} and something will happen.`,
  eggReady: "It's moving. Give it a name and it will hatch.",
  eggHow: "Get questions right in your sets to warm it up.",
  name: "Name",
  namePlaceholder: "Pebble",
  hatch: "Hatch",
  hatching: "Hatching…",

  // The pet screen.
  rare: "Rare",
  growth: "Growth",
  growthTotal: (n: number) => `${n} correct answer${n === 1 ? "" : "s"}`,
  todayGoal: "Today",
  todayOf: (n: number, goal: number) => `${Math.min(n, goal)} / ${goal} correct`,
  goalDone: "Fed for today",
  streak: "Streak",
  streakDays: (n: number) => `${n} day${n === 1 ? "" : "s"}`,
  capReached: "That's all the growing it can do today - the rest still earns you marks.",
  howItWorks: "Each correct answer is 1 growth, up to 30 a day. Getting 5 right in a day feeds it.",
  practise: "Practise a set",

  moods: {
    happy: (name: string) => `${name} is very pleased with you today.`,
    content: (name: string) => `${name} is watching you work. Keep going.`,
    waiting: (name: string) => `${name} is waiting. Not impatiently. Mostly.`,
    asleep: (name: string) => `${name} fell asleep. One correct answer should wake it up.`,
    back: (name: string) => `Oh. You're back. ${name} wasn't waiting or anything.`,
  } satisfies Record<Mood, (name: string) => string>,

  // The Pet House: playing, and spending points.
  points: (n: number) => `${n.toLocaleString("en")} point${n === 1 ? "" : "s"}`,
  play: "Play",
  clothes: "Clothes",
  furniture: "Furniture",
  playFree: "Always free.",
  hug: "Hug",
  ball: "Play ball",
  snacks: "Snacks",
  snacksLeft: (name: string, n: number) =>
    n === 0
      ? `${name} is full. Try again tomorrow.`
      : `A snack keeps ${name} happy all day. Room for ${n} more today.`,
  statuses: {
    hunger: "Hunger",
    health: "Health",
    mood: "Mood",
  } satisfies Record<Status, string>,
  // From one block to five.
  statusWords: {
    hunger: ["Hungry", "Peckish", "Could eat", "Nearly full", "Full"],
    health: ["Rusty", "Tired", "Okay", "Good", "Great"],
    mood: ["Sleepy", "Sleepy", "Waiting", "Content", "Happy"],
  } satisfies Record<Status, readonly string[]>,
  statusHow: "Right answers and snacks fill it up. Practising often keeps it healthy.",
  clothesKinds: {
    hats: "Hats",
    tops: "Tops",
    pants: "Pants",
    accessories: "Accessories",
  } satisfies Record<ClothesKind, string>,
  furnitureIntro: "Yours to keep. Each piece has its own spot in the room.",
  hugged: (name: string) => `${name} pretends not to like hugs. ${name} is lying.`,
  played: (name: string) => `${name} is getting good at this.`,
  eating: (name: string, food: string) => `${name} is having the ${food.toLowerCase()}.`,
  items: {
    cookie: "Cookie",
    watermelon: "Watermelon",
    croissant: "Croissant",
    satay: "Satay",
    "ais-kacang": "Ais kacang",
    "nasi-lemak": "Nasi lemak",
    scarf: "Red scarf",
    glasses: "Study glasses",
    backpack: "Backpack",
    cape: "Navy cape",
    labcoat: "Lab coat",
    gradcap: "Graduation cap",
    santahat: "Santa hat",
    xmasshirt: "Christmas jumper",
    lights: "Fairy lights",
    picture: "Star picture",
    bookshelf: "Bookshelf",
    lamp: "Floor lamp",
    desk: "Study desk",
    rug: "Round rug",
    bed: "Star bed",
    plant: "Potted plant",
    beanbag: "Beanbag",
    rename: "Rename pet",
  } satisfies Record<PetItem, string>,
  off: (percent: number) => `-${percent}%`,
  free: "Free",
  buy: "Buy",
  needMore: (n: number) => `Need ${n.toLocaleString("en")} more`,
  full: "Full",
  confirmBuy: "Yes",
  cancel: "No",
  buying: "Buying…",
  wear: "Wear",
  takeOff: "Take off",
  putOut: "Put out",
  putAway: "Put away",
  badItem: "That isn't something you can use.",
  rename: "Rename",
  renameLabel: (name: string) => `New name for ${name}`,
  renameFor: (price: string) => `Rename · ${price}`,
  renaming: "Renaming…",
  keepName: "Cancel",
  nothingYet: "Nothing here yet.",
  refused: {
    notReleased: "That isn't on sale right now.",
    sameName: "That's already its name.",
    noPet: "Hatch your egg first.",
    owned: "You already have that.",
    full: `That's ${SNACKS_A_DAY} snacks today. Try again tomorrow.`,
    cannotAfford: "You don't have enough points for that.",
    priceChanged: "The price has just changed. Check it and try again.",
  } satisfies Record<PetRefusal, string>,

  // The scroll behind the "?".
  rules: {
    open: "How pets evolve",
    title: "How pets evolve",
    steps: [
      { title: "Hatch", body: `Get ${HATCH_GROWTH} questions right and your egg hatches.`, picture: "/pet/eggs/fire.png" },
      { title: "Grow", body: `Every right answer is 1 growth, up to ${DAILY_GROWTH_CAP} a day.`, picture: "/pet/pets/fire-content.png" },
      { title: "Evolve", body: `At ${EVOLVE_GROWTH} growth, your pet evolves.`, picture: "/pet/scroll/evolved.png" },
      { title: "Catch a new one", body: "Then pick another egg. Extra answers carry over to it.", picture: "/pet/eggs/water.png" },
      { title: "Collect them all", body: `${PETS_PER_ELEMENT} pets in each element, ${PETS_IN_ALL} in all. No repeats until you have all ${PETS_PER_ELEMENT}.`, picture: "/pet/pets/gravity-content.png" },
      { title: "Get lucky", body: "About 1 egg in 20 hatches in rare, shiny colours.", picture: "/pet/pets/earth-rare-happy.png" },
    ],
    note: "Points can't buy growth. Only right answers count.",
    progress: (name: string, growth: number) =>
      growth >= EVOLVE_GROWTH ? `${name} is ready to evolve!` : `${name}: ${growth} of ${EVOLVE_GROWTH} growth`,
    close: "Got it",
  },

  // What the actions send back.
  mustBeStudent: "You must be signed in as a student.",
  badElement: "Pick one of the eggs.",
  alreadyPicked: "You've already picked your egg.",
  pickFirst: "Pick an egg first.",
  notReady: "It isn't ready to hatch yet.",
  alreadyHatched: "It has already hatched.",
  nameRequired: "Give it a name.",
  nameTooLong: (max: number) => `Keep the name to ${max} characters or fewer.`,
  hatched: (name: string) => `${name} hatched!`,
};
