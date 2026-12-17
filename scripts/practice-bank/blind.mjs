// Blind check of answer keys: a second writer answers every question
// without seeing the key, and any disagreement is reviewed by hand.
//
//   node scripts/practice-bank/blind.mjs strip <chapter.json> <blind.json>
//     writes the questions with no answer or explanation, numbered from 1
//   node scripts/practice-bank/blind.mjs compare <chapter.json> <answers.json>
//     answers.json = {"1": "A", "2": "C", ...}; prints every mismatch
import fs from "fs";

const [mode, chapterFile, other] = process.argv.slice(2);
const chapter = JSON.parse(fs.readFileSync(chapterFile, "utf8"));
if (mode === "strip") {
  const blind = chapter.questions.map((q, i) => ({ n: i + 1, body: q.body, options: q.options }));
  fs.writeFileSync(other, JSON.stringify({ subject: chapter.subject, chapterName: chapter.chapterName, questions: blind }, null, 1));
  console.log(`${blind.length} questions written to ${other}`);
} else if (mode === "compare") {
  const answers = JSON.parse(fs.readFileSync(other, "utf8"));
  let bad = 0;
  chapter.questions.forEach((q, i) => {
    const a = answers[String(i + 1)];
    if (a !== q.answer) {
      bad++;
      console.log(`Q${i + 1}: key ${q.answer}, checker ${a ?? "-"}  ${q.body.replace(/\s+/g, " ").slice(0, 100)}`);
    }
  });
  console.log(`${chapterFile}: ${bad} disagreement(s)`);
} else {
  throw new Error("mode must be strip or compare");
}
