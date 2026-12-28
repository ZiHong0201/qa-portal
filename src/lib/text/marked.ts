import { defineText } from "@/lib/i18n";

// The student's marked answers: the badge on their bar, the banner on their
// home page and the page both lead to.
export const markedText = defineText({
  en: {
    // The bar's badge, read out by a screen reader.
    chipLabel: (n: number) => `Your teacher marked ${n} answer${n === 1 ? "" : "s"}`,
    chipShort: "Marked",
    bannerTitle: (n: number) => `Your teacher has marked ${n} of your answer${n === 1 ? "" : "s"}`,
    bannerAction: "Tap to see your marks and comments",
    title: "Marked answers",
    intro: "Your written and structured answers, once your teacher has marked them. Newest first.",
    none: "Nothing marked yet. Answers you write show up here once your teacher marks them.",
    newTag: "New",
    yourAnswer: "Your answer",
    photos: (n: number) => `${n} photo${n === 1 ? "" : "s"} of your working`,
    teacherComment: "Teacher's comment",
    comment: "Comment",
    byAi: "Marked by AI. If it looks wrong, ask your teacher to check it.",
    marks: (got: number, of: number) => `${got} / ${of} marks`,
    wrong: "Not accepted",
    markedOn: "Marked",
    openSet: "Open the set",
  },
  zh: {
    chipLabel: (n: number) => `老师已批改你的 ${n} 个答案`,
    chipShort: "已批改",
    bannerTitle: (n: number) => `老师已批改你的 ${n} 个答案`,
    bannerAction: "点这里看分数和老师的评语",
    title: "已批改的答案",
    intro: "老师批改好的书面题和结构题答案，最新的在最上面。",
    none: "还没有批改好的答案。你写的答案批改后会出现在这里。",
    newTag: "新",
    yourAnswer: "你的答案",
    photos: (n: number) => `${n} 张解题照片`,
    teacherComment: "老师的评语",
    comment: "评语",
    byAi: "由 AI 批改。如果觉得有错，请老师再看一次。",
    marks: (got: number, of: number) => `${got} / ${of} 分`,
    wrong: "不正确",
    markedOn: "批改于",
    openSet: "打开这份练习",
  },
});
