import { defineText } from "@/lib/i18n";

// Newly released sets: the chip on the student's bar, the banner on their
// home page and the page both lead to.
export const newSetsText = defineText({
  en: {
    chipLabel: (n: number) => `${n} new set${n === 1 ? "" : "s"} released`,
    chipShort: "New sets",
    bannerTitle: (n: number) => `Your teacher has released ${n} new set${n === 1 ? "" : "s"}`,
    bannerAction: "Tap to see what's new",
    title: "New sets",
    intro: "The sets your teacher released most recently, newest first.",
    none: "No new sets right now. They show up here when your teacher releases one.",
    newTag: "New",
    questions: (n: number) => `${n} question${n === 1 ? "" : "s"}`,
    releasedOn: (date: string) => `Released ${date}`,
    allSets: "All my sets",
  },
  zh: {
    chipLabel: (n: number) => `有 ${n} 份新练习`,
    chipShort: "新练习",
    bannerTitle: (n: number) => `老师开放了 ${n} 份新练习`,
    bannerAction: "点这里看看有什么新练习",
    title: "新练习",
    intro: "老师最近开放的练习，最新的在最上面。",
    none: "目前没有新练习。老师开放新练习后会出现在这里。",
    newTag: "新",
    questions: (n: number) => `${n} 题`,
    releasedOn: (date: string) => `${date}开放`,
    allSets: "我的全部练习",
  },
});
