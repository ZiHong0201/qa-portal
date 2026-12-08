import { defineText } from "@/lib/i18n";

// The student's past paper library. Paper titles, sources and subject names
// are typed by staff and never translated.
export const papersText = defineText({
  en: {
    backHome: "Home",
    papers: "Past Papers",
    intro: "Past-year exam papers your teacher has shared. Try one under exam conditions, then check your answers.",
    notSetUp:
      "Your grade and subjects haven't been set yet. Ask your teacher to set them before you can see your papers.",
    all: "All",
    joinSubjects: (names: string[]) => names.join(", "),
    paperCount: (n: number) => `${n} paper${n === 1 ? "" : "s"}`,
    noPapers: (grade: string, subjects: string) =>
      `No papers shared yet for ${grade} ${subjects}. Check back soon.`,
    openPaper: "Open paper",
    answers: "Answers",
    answersSoon: "Answers not released yet",
  },
  zh: {
    backHome: "首页",
    papers: "历年试卷",
    intro: "老师分享的历年考试试卷。先在考试的状态下做一份，再对答案。",
    notSetUp: "你的年级和科目还没有设定。请先让老师帮你设定，才能看到你的试卷。",
    all: "全部",
    joinSubjects: (names: string[]) => names.join("、"),
    paperCount: (n: number) => `${n} 份试卷`,
    noPapers: (grade: string, subjects: string) => `${grade} ${subjects} 暂时还没有分享的试卷，请迟些再来看看。`,
    openPaper: "打开试卷",
    answers: "答案",
    answersSoon: "答案还没公布",
  },
});
