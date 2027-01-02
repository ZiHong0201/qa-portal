// The six sets, in order, with the objective answer letters spread evenly.
import * as O from "./objective.mjs";
import * as S from "./structured.mjs";

const TITLE = "Science Form 3 — Chapter 1: Stimuli and Responses";
const ORGANS = [
  ["skin", 3, "The Skin", "the sense of touch", "the layers of the skin, the five receptors, how a stimulus is felt, and why some parts of the body are more sensitive than others"],
  ["tongue", 4, "The Tongue", "the sense of taste", "the papillae and taste buds, how taste is detected, the five basic tastes, the sensitive areas of the tongue, and how smell helps taste"],
  ["nose", 5, "The Nose", "the sense of smell", "the parts of the nose, how smell is detected, why a cold affects smell and taste, and the importance of the sense of smell"],
];

const LETTERS = "ABCD";
const right = (o) => o.findIndex((x) => x.startsWith("*"));
const plain = (s) => s.replace(/^\*/, "");
const ordered = (o) => o.map(plain).every((x) => /^[A-Z]$/.test(x));
const hash = (t) => [...t].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)) >>> 0, 7) >>> 5;
/** Moves the right answer to one of the letters used least so far. Options with an order of their own stay. */
function spread(questions) {
  const used = [0, 0, 0, 0];
  const fixed = questions.map((x) => x.keep || ordered(x.options));
  questions.forEach((x, i) => { if (fixed[i]) used[right(x.options)]++; });
  let last = -1, before = -1;
  return questions.map((x, i) => {
    let at = right(x.options), options = x.options;
    if (!fixed[i]) {
      const open = [0, 1, 2, 3].filter((k) => !(k === last && k === before));
      const least = Math.min(...open.map((k) => used[k]));
      const pool = open.filter((k) => used[k] === least);
      const want = pool[hash(x.body) % pool.length];
      const others = options.filter((_, k) => k !== at);
      options = [...others.slice(0, want), options[at], ...others.slice(want)];
      at = want; used[at]++;
    }
    before = last; last = at;
    return { ...x, options };
  });
}

export const OBJECTIVE = ORGANS.map(([key, n, name, sense, about]) => ({
  id: `f3c1senses-${key}`, paper: "P1", title: `${TITLE}, Set ${n}: ${name}`,
  description: `${O[key].length} objective questions on ${sense}: ${about}.`,
  questions: spread(O[key]).map((x) => {
    const options = x.options.map(plain), at = right(x.options);
    if (options.length !== 4 || new Set(options).size !== 4 || x.options.filter((o) => o.startsWith("*")).length !== 1) throw new Error(`Options of "${x.body}"`);
    return { body: x.body, options, answer: at, letter: LETTERS[at], pic: x.pic ?? null, explanation: x.explanation + (x.from ? `\n\nSource: ${x.from}` : "") };
  }),
}));

export const STRUCTURED = ORGANS.map(([key, n, name, sense, about]) => ({
  id: `f3c1senses-${key}-b`, paper: "P2B", title: `${TITLE}, Set ${n}: ${name}, Section B (Structured)`,
  description: `${S[key].length} structured questions on ${sense}: ${about}.`,
  questions: S[key].map((x) => {
    if (new Set(x.parts.map((p) => p[0])).size !== x.parts.length) throw new Error(`Labels of "${x.stem}"`);
    return { stem: (x.from ? `${x.from}\n\n` : "") + x.stem, pic: x.pic ?? null, parts: x.parts.map(([label, body, marks, scheme]) => ({ label, body, marks, scheme })) };
  }),
}));
