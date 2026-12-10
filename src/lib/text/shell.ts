import { defineText } from "@/lib/i18n";

// The frame around every student page: the nav bar and its phone drawer, the
// notices under it.
export const shellText = defineText({
  en: {
    home: "Home",
    mySets: "My Sets",
    quizBots: "Quiz Bots",
    simulations: "Simulations",
    pastPapers: "Library",
    giftExchange: "Gift Exchange",
    recordings: "Recordings",
    scoreboard: "Scoreboard",
    feedback: "Feedback",
    myPet: "My Pet",
    myChildren: "My Children",
    fees: "Fees",
    changePassword: "Change password",
    myAccount: "My account",
    points: "points",
    pts: "pts",
    logOut: "Log out",
    loggingOut: "Logging out…",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    devDisclaimer: "This site is still under development, all data will be cleared on 1 January 2027",
    resetToday: (date: string) => `Marks and points are being reset today (${date}).`,
    resetSoon: (date: string, days: number) =>
      `Heads up: all marks, points and streaks reset on ${date} - ${days} day${days === 1 ? "" : "s"} away. Spend your points before then.`,
    logIn: "Log in",
    // What every student action says to a suspended account; SUSPENDED_ERROR
    // in lib/suspension.ts is the English of this.
    suspended: "Your account is suspended. Please contact admin if you think this is a mistake.",
  },
  zh: {
    home: "首页",
    mySets: "我的练习",
    quizBots: "答题机器人",
    simulations: "模拟实验",
    pastPapers: "资料库",
    giftExchange: "礼品兑换",
    recordings: "课堂录像",
    scoreboard: "排行榜",
    feedback: "意见反馈",
    myPet: "我的宠物",
    myChildren: "我的孩子",
    fees: "学费",
    changePassword: "修改密码",
    myAccount: "我的账号",
    points: "积分",
    pts: "积分",
    logOut: "登出",
    loggingOut: "正在登出…",
    openMenu: "打开菜单",
    closeMenu: "关闭菜单",
    devDisclaimer: "本网站仍在开发中，所有资料将于 2027 年 1 月 1 日清除",
    resetToday: (date: string) => `今天（${date}）将重置所有分数和积分。`,
    resetSoon: (date: string, days: number) =>
      `提醒：所有分数、积分和连续签到将于 ${date} 重置，还有 ${days} 天。请在那之前用掉你的积分。`,
    logIn: "登录",
    suspended: "你的账号已停用。如果你觉得有误，请联系管理员。",
  },
});
