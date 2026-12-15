import { defineText } from "@/lib/i18n";

// The quiz bots: the /dashboard/bots list, the chat, and the bot actions.
export const botText = defineText({
  en: {
    // List page
    title: "Quiz Bots",
    intro: (perCorrect: number, cap: number) =>
      `Quick practice questions, one subject per bot. Each right answer is worth ${perCorrect} mark, up to ${cap} marks a day across all bots — keep practising after that just for fun.`,
    marksToday: (n: number, cap: number) => `${n} / ${cap} marks today`,
    answeredToday: (n: number) => `${n} answered today`,
    startQuiz: "Start quiz →",
    continueQuiz: "Continue →",
    noBots:
      "There's no quiz bot for your subjects yet. ScienceBot is for Science, PhyBot for Physics, and ChemBot and BioBot for Form 4 and 5 Chemistry and Biology.",
    blurb: (subject: string) => `Quick ${subject} questions on any chapter you pick.`,

    // Chat
    back: "← All bots",
    hello: (name: string, subject: string) =>
      `Hi! I'm ${name}. I'll ask you quick ${subject} questions. Pick a chapter above to focus on it, or stay on Mixed for a bit of everything. Tap an answer to reply.`,
    thinking: (name: string) => `${name} is writing questions…`,
    right: (points: number) => (points > 0 ? `✅ Correct! +${points} mark` : "✅ Correct!"),
    capReached: " (today's marks are all used up — still good practice!)",
    wrong: (letter: string) => `❌ Not quite. The answer is ${letter}.`,
    next: "Next question",
    limitReached: (name: string) => `${name} has asked all its questions for today. See you tomorrow!`,
    capNote: (cap: number) => `You've earned all ${cap} bot marks for today. You can keep practising, but answers won't add marks until tomorrow.`,
    retry: "Try again",

    // Actions
    studentsOnly: "Quiz bots are for students only.",
    notYourBot: "This bot isn't for your subjects.",
    botBusy: (name: string) => `${name} couldn't write questions just now. Please try again in a minute.`,
    questionGone: "That question isn't available any more.",
    alreadyAnswered: "You've already answered that one.",
    chapterNotAllowed: "That chapter isn't open to your form.",

    // Chapter picker
    chapterLabel: "Revise",
    mixed: "Mixed: all chapters",
    languageLabel: "Language",
    languageMs: "Bahasa Melayu",
    languageEn: "English",
    languageBoth: "English + BM terms",
    chapterOption: (number: number, en: string, ms: string) => `Chapter ${number}: ${en} (${ms})`,
    diagramAlt: "Diagram for this question",
  },
  zh: {
    title: "答题机器人",
    intro: (perCorrect: number, cap: number) =>
      `每个机器人负责一个科目，出快速练习题。每答对一题得 ${perCorrect} 分，所有机器人加起来每天最多 ${cap} 分——之后还可以继续练习。`,
    marksToday: (n: number, cap: number) => `今天 ${n} / ${cap} 分`,
    answeredToday: (n: number) => `今天答了 ${n} 题`,
    startQuiz: "开始答题 →",
    continueQuiz: "继续 →",
    noBots:
      "你的科目还没有答题机器人。ScienceBot 给科学，PhyBot 给物理，ChemBot 和 BioBot 给中四、中五的化学和生物。",
    blurb: (subject: string) => `任选课题，练习快速的${subject}题目。`,

    back: "← 所有机器人",
    hello: (name: string, subject: string) =>
      `你好！我是 ${name}。我会问你一些${subject}的快速问题。在上方选一个课题专心练习，或者选“综合”什么都来一点。点选答案就可以回答。`,
    thinking: (name: string) => `${name} 正在出题…`,
    right: (points: number) => (points > 0 ? `✅ 答对了！+${points} 分` : "✅ 答对了！"),
    capReached: "（今天的分数已经满了——但还是很好的练习！）",
    wrong: (letter: string) => `❌ 差一点。答案是 ${letter}。`,
    next: "下一题",
    limitReached: (name: string) => `${name} 今天的题目都问完了，明天见！`,
    capNote: (cap: number) => `你今天已经拿满 ${cap} 分了。可以继续练习，但要到明天才会再加分。`,
    retry: "再试一次",

    studentsOnly: "答题机器人只限学生使用。",
    notYourBot: "这个机器人不属于你修读的科目。",
    botBusy: (name: string) => `${name} 现在出不了题，请过一分钟再试。`,
    questionGone: "这道题已经不能作答了。",
    alreadyAnswered: "这题你已经答过了。",
    chapterNotAllowed: "你的年级不能选这个课题。",

    chapterLabel: "复习",
    mixed: "综合：所有课题",
    languageLabel: "语言",
    languageMs: "马来文",
    languageEn: "英文",
    languageBoth: "英文＋马来文术语",
    chapterOption: (number: number, en: string, ms: string) => `第 ${number} 章：${en}（${ms}）`,
    diagramAlt: "这道题的图",
  },
});
