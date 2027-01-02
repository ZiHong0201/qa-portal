// The 16 sets, in order, with their answer letters spread evenly.
import * as F1 from "./form1.mjs";
import * as F2 from "./form2.mjs";
import * as F3 from "./form3.mjs";

const SCHOOL = "SMJK Katholik Petaling Jaya";
const set = (form, ch, topic, name, questions, about, subs) => ({
  form, ch, questions, past: name.startsWith("Past"),
  key: `f${form}c${ch}-${name.startsWith("Past") ? "py" : "pr"}${name.at(-1)}`,
  title: `Science Form ${form} — Chapter ${ch}: ${topic}, ${name}`,
  description: name.startsWith("Past")
    ? `${questions.length} objective questions from ${SCHOOL} Form ${form} Science school papers, ${form === 3 ? 2022 : 2019} to 2025, on ${about} (${subs}). The source of each question is under its explanation.`
    : `${questions.length} objective practice questions with diagrams on ${about} (${subs}). Written for the portal from the 2027 Form ${form} Science notes; not past-year questions.`,
});

const LETTERS = "ABCD";
const right = (o) => o.findIndex((x) => x.startsWith("*"));
const plain = (s) => s.replace(/^\*/, "");
/** Options with an order of their own (numbers from small to big, "P", "P and Q") stay as written. */
function ordered(options) {
  const o = options.map(plain);
  if (o.every((x) => /^[A-Z](( and |, )[A-Z])*$/.test(x))) return true;
  const n = o.map((x) => (/^[\d.]/.test(x) ? parseFloat(x.replaceAll(" ", "")) : NaN));
  return n.every((v, i) => !Number.isNaN(v) && (i === 0 || v > n[i - 1]));
}
/** The same number every time for the same question, so a rebuild changes nothing. */
const hash = (t) => [...t].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)) >>> 0, 7) >>> 5;
/** Practice sets were written with many right answers first; move those to the letter used least so far. */
function spread(questions) {
  const used = [0, 0, 0, 0];
  const fixed = questions.map((x) => x.keep || ordered(x.options));
  questions.forEach((x, i) => { if (fixed[i]) used[right(x.options)]++; });
  let last = -1, before = -1;
  return questions.map((x, i) => {
    let at = right(x.options);
    let options = x.options;
    if (!fixed[i]) {
      const least = Math.min(...used);
      const open = [0, 1, 2, 3].filter((k) => used[k] <= least + 1 && !(k === last && k === before));
      const want = open[hash(x.body) % open.length];
      const others = options.filter((_, k) => k !== at);
      options = [...others.slice(0, want), options[at], ...others.slice(want)];
      at = want; used[at]++;
    }
    before = last; last = at;
    return { ...x, options };
  });
}

const P = (src, form) => `\n\nSource: adapted from ${SCHOOL}, Form ${form} Science, ${src[0]}, Section A Q${src[1]}`;
export const SETS = [
  set(1, 1, F1.CH1, "Past Year Set 1", F1.ch1Past, "physical quantities, measuring tools, density and scientific investigation", "1.1 to 1.7"),
  set(1, 1, F1.CH1, "Practice Set 1", F1.ch1Measure, "units, prefixes, measuring tools, accuracy and errors", "1.3 and 1.4"),
  set(1, 1, F1.CH1, "Practice Set 2", F1.ch1Investigate, "density, the steps of a scientific investigation and scientific attitudes", "1.5 to 1.7"),
  set(1, 2, F1.CH2, "Past Year Set 1", F1.ch2Past, "cells, cell organisation, respiration and photosynthesis", "2.1 and 2.2"),
  set(1, 2, F1.CH2, "Practice Set 1", F1.ch2Practice, "the microscope, cell structures, specialised cells, cell organisation, respiration and photosynthesis", "2.1 and 2.2"),
  set(2, 2, F2.CH2, "Past Year Set 1", F2.ch2Past, "food webs, nutrient cycles, interactions between organisms and a balanced ecosystem", "2.1 to 2.4"),
  set(2, 2, F2.CH2, "Practice Set 1", F2.ch2Energy, "energy flow, food webs and the water, carbon and oxygen cycles", "2.1 and 2.2"),
  set(2, 2, F2.CH2, "Practice Set 2", F2.ch2Interaction, "interactions between organisms, populations, adaptation and caring for the ecosystem", "2.3 and 2.4"),
  set(2, 3, F2.CH3, "Past Year Set 1", F2.ch3Past, "classes of food, food tests, a balanced diet, digestion and absorption", "3.1 to 3.4"),
  set(2, 3, F2.CH3, "Practice Set 1", F2.ch3Practice, "classes of food, food tests, energy in food, digestion and absorption", "3.1 to 3.4"),
  set(3, 2, F3.CH2, "Past Year Set 1", F3.ch2Past, "the respiratory system, breathing, the exchange of gases, pollutants and adaptations", "2.1 to 2.4"),
  set(3, 2, F3.CH2, "Practice Set 1", F3.ch2Breathing, "the respiratory system, breathing and the exchange of gases", "2.1 and 2.2"),
  set(3, 2, F3.CH2, "Practice Set 2", F3.ch2Health, "respiratory health, adaptations of animals and the exchange of gases in plants", "2.3 to 2.5"),
  set(3, 3, F3.CH3, "Past Year Set 1", F3.ch3Past, "the heart, blood vessels, blood and circulation in animals", "3.1 to 3.5"),
  set(3, 3, F3.CH3, "Practice Set 1", F3.ch3Human, "the heart, circulation, blood vessels, blood and blood groups", "3.1 to 3.3, and 3.5"),
  set(3, 3, F3.CH3, "Practice Set 2", F3.ch3Plant, "transport in plants, transpiration and the potometer", "3.1, 3.4 and 3.5"),
].map((s) => ({
  ...s,
  questions: (s.past ? s.questions : spread(s.questions)).map((x) => {
    if (s.past !== Boolean(x.src)) throw new Error(`${s.title}: source missing or not expected: ${x.body}`);
    const at = right(x.options);
    if (x.options.length !== 4 || new Set(x.options.map(plain)).size !== 4 || x.options.filter((o) => o.startsWith("*")).length !== 1) throw new Error(`${s.title}: options of "${x.body}"`);
    return { topic: x.topic, body: x.body, options: x.options.map(plain), answer: at, letter: LETTERS[at], pic: x.pic ?? null,
      explanation: x.explanation + (x.src ? P(x.src, s.form) : "") };
  }),
}));
