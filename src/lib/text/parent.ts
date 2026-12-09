import { defineText } from "@/lib/i18n";

// The parent's pages (/parent): their children's progress, and the fees page
// to come. In the language the parent picks, like the student pages.

export const parentText = defineText({
  en: {
    hello: (name: string) => (name ? `Hi, ${name}` : "Hi there"),
    homeIntro: "Here's how your children are doing this week.",
    noChildren: "No children are linked to your account yet. If you think one should be, ask your child's teacher.",
    notVerified: "Not verified yet",
    notVerifiedShort: "Hasn't set up their account yet",
    notVerifiedHelp: (name: string) =>
      `${name} has not verified their account yet. We emailed them a link to set their password - ask them to check their inbox and spam folder. If the link has run out, they can use "Forgot password?" on the login page.`,
    suspended: "Suspended",
    suspendedShort: "Account suspended - please speak to the centre",
    suspendedHelp: (since: string) => `The account was suspended on ${since}. Please speak to the centre.`,
    reason: "Reason",
    noGrade: "No year / form yet",
    noSubjects: "No subjects yet. The centre will add them.",

    // The week strip: Monday first.
    thisWeek: "This week",
    weekLetters: ["M", "T", "W", "T", "F", "S", "S"],
    onPortal: (n: number) => (n === 1 ? "On the portal 1 day" : `On the portal ${n} days`),
    streak: (n: number) => (n === 1 ? "1-day streak" : `${n}-day streak`),
    longest: (n: number) => `Best streak: ${n === 1 ? "1 day" : `${n} days`}`,

    setsFinished: "Sets finished",
    accuracy: "Accuracy",
    accuracyNote: (marked: number) => (marked === 1 ? "of 1 marked answer" : `of ${marked} marked answers`),
    noAccuracy: "Nothing marked yet",
    marksEarned: "Marks earned",
    awaiting: (n: number) => (n === 1 ? "1 answer waiting for the teacher" : `${n} answers waiting for the teacher`),

    bySubject: "Subjects",
    questionsOf: (done: number, all: number) => `${done} of ${all} questions`,
    noSets: "No sets released yet",
    recent: "Latest answers",
    noAnswers: "No answers yet.",
    status: {
      PENDING: "Waiting for marking",
      CORRECT: "Correct",
      INCORRECT: "Not correct",
      APPROVED: "Correct",
      REJECTED: "Not correct",
    } as Record<"PENDING" | "CORRECT" | "INCORRECT" | "APPROVED" | "REJECTED", string>,
    marks: (got: number, of: number) => `${got}/${of}`,
    allChildren: "All children",

    feesTitle: "Fees",
    comingSoon: "Coming soon",
    feesSoon: "You will be able to see your children's fees and receipts here. This page is not ready yet.",

    // The tab bar along the bottom of a phone.
    tabChildren: "Children",
    tabFees: "Fees",
    tabAccount: "Account",
    installTitle: "Add to your home screen",
    accountRemoved: "This parent account has been removed by the centre. If you think this is a mistake, please speak to the centre.",
  },
  zh: {
    hello: (name: string) => (name ? `${name}，你好` : "你好"),
    homeIntro: "看看孩子们这个星期的学习情况。",
    noChildren: "你的账号还没有关联任何孩子。如果应该有，请联系孩子的老师。",
    notVerified: "尚未验证",
    notVerifiedShort: "还没有设定账号",
    notVerifiedHelp: (name: string) =>
      `${name} 还没有验证账号。我们已寄出设定密码的链接，请提醒孩子查看收件箱和垃圾邮件。如果链接已过期，可以在登录页面使用“忘记密码？”。`,
    suspended: "已暂停",
    suspendedShort: "账号已暂停，请联系补习中心",
    suspendedHelp: (since: string) => `此账号已于 ${since} 暂停，请联系补习中心。`,
    reason: "原因",
    noGrade: "还没有年级",
    noSubjects: "还没有科目，补习中心会为孩子添加。",

    thisWeek: "本周",
    weekLetters: ["一", "二", "三", "四", "五", "六", "日"],
    onPortal: (n: number) => `本周上线 ${n} 天`,
    streak: (n: number) => `连续 ${n} 天`,
    longest: (n: number) => `最长连续：${n} 天`,

    setsFinished: "完成的练习",
    accuracy: "正确率",
    accuracyNote: (marked: number) => `共 ${marked} 个已批改的答案`,
    noAccuracy: "还没有批改的答案",
    marksEarned: "获得的分数",
    awaiting: (n: number) => `${n} 个答案等待老师批改`,

    bySubject: "科目",
    questionsOf: (done: number, all: number) => `已答 ${done} / ${all} 题`,
    noSets: "还没有发布练习",
    recent: "最近的答案",
    noAnswers: "还没有答案。",
    status: {
      PENDING: "等待批改",
      CORRECT: "正确",
      INCORRECT: "不正确",
      APPROVED: "正确",
      REJECTED: "不正确",
    },
    marks: (got: number, of: number) => `${got}/${of}`,
    allChildren: "所有孩子",

    feesTitle: "学费",
    comingSoon: "即将推出",
    feesSoon: "以后你可以在这里查看孩子的学费和收据。这个页面还在准备中。",

    tabChildren: "孩子",
    tabFees: "学费",
    tabAccount: "账号",
    installTitle: "添加到主屏幕",
    accountRemoved: "这个家长账号已被补习中心移除。如果你认为这是错误，请联系补习中心。",
  },
});
