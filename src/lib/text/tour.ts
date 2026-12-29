import { defineText } from "@/lib/i18n";

// The intro tour on a student's home page (components/intro-tour.tsx): one
// title and body per step, keyed by the step's id there.
type Step = { title: string; body: string };

export const tourText = defineText<{
  next: string;
  back: string;
  skip: string;
  finish: string;
  start: string;
  takeTour: string;
  progress: (n: number, of: number) => string;
  steps: Record<
    | "welcome"
    | "continue"
    | "subjects"
    | "learn"
    | "tabs"
    | "points"
    | "rewards"
    | "checkIn"
    | "notices"
    | "classes"
    | "pet"
    | "account"
    | "done",
    Step
  >;
}>({
  en: {
    next: "Next",
    back: "Back",
    skip: "Skip tour",
    finish: "Let's go!",
    start: "Show me around",
    takeTour: "Take the tour",
    progress: (n, of) => `${n} of ${of}`,
    steps: {
      welcome: {
        title: "Welcome to your Exercise Portal 👋",
        body: "Here's a quick look at where everything is. It takes less than a minute, and you can skip it at any time.",
      },
      continue: {
        title: "Start here",
        body: "This button always takes you to the set you should do next, or back to the one you left halfway.",
      },
      subjects: {
        title: "Your subjects",
        body: "Each of your subjects has a card with your progress. Tap one to see all its question sets.",
      },
      learn: {
        title: "Everything to practise",
        body: "Question sets, quiz bots, live quizzes and past papers all live here.",
      },
      tabs: {
        title: "Your quick tabs",
        body: "The pages you use most are always at the bottom of the screen, one tap away.",
      },
      points: {
        title: "Your points",
        body: "Every correct answer earns points. Keep an eye on your total here.",
      },
      rewards: {
        title: "Spend your points",
        body: "Swap points for gifts, check where you stand on the scoreboard, and more.",
      },
      checkIn: {
        title: "Check in every day",
        body: "Check in once a day for bonus marks to spend on gifts. Keep your streak going for an extra bonus every week!",
      },
      notices: {
        title: "Notices from your centre",
        body: "News and reminders from your teachers show up here. Check them now and then.",
      },
      classes: {
        title: "Your classes",
        body: "Your class timetable for the week, with today's classes marked.",
      },
      pet: {
        title: "Meet your study buddy",
        body: "Tap your pet for study tips, or a hint while you're answering a question.",
      },
      account: {
        title: "Your account",
        body: "Change your password or log out here. You can also take this tour again from this menu.",
      },
      done: {
        title: "You're all set! 🎉",
        body: "That's everything. Have fun, and good luck with your practice!",
      },
    },
  },
  zh: {
    next: "下一步",
    back: "上一步",
    skip: "跳过导览",
    finish: "开始吧！",
    start: "带我看看",
    takeTour: "功能导览",
    progress: (n, of) => `${n} / ${of}`,
    steps: {
      welcome: {
        title: "欢迎来到练习平台 👋",
        body: "带你快速认识各个功能，不到一分钟，随时可以跳过。",
      },
      continue: {
        title: "从这里开始",
        body: "这个按钮会带你去下一份该做的练习，或回到你做到一半的那份。",
      },
      subjects: {
        title: "你的科目",
        body: "每个科目都有一张卡片显示你的进度，点进去就能看到它所有的练习。",
      },
      learn: {
        title: "所有练习都在这里",
        body: "练习题、问答机器人、现场测验和历年试卷，都在这里找得到。",
      },
      tabs: {
        title: "快捷标签",
        body: "最常用的页面一直在屏幕底部，点一下就到。",
      },
      points: {
        title: "你的积分",
        body: "每答对一题就能赚积分，你的总分显示在这里。",
      },
      rewards: {
        title: "用积分换奖励",
        body: "用积分兑换礼品、看看自己在排行榜上的名次，还有更多。",
      },
      checkIn: {
        title: "每天签到",
        body: "每天签到一次就能领奖励分，可以拿去换礼品。连续签到每满一周还有额外奖励！",
      },
      notices: {
        title: "中心公告",
        body: "老师发布的消息和提醒会显示在这里，记得常来看看。",
      },
      classes: {
        title: "你的课程",
        body: "本周的上课时间表，今天的课会特别标出。",
      },
      pet: {
        title: "认识你的学习伙伴",
        body: "点一下宠物就能看学习小贴士，答题时还能拿到提示。",
      },
      account: {
        title: "你的账号",
        body: "在这里更改密码或登出，也可以从这个菜单再看一次导览。",
      },
      done: {
        title: "准备好了！🎉",
        body: "就是这些啦。祝你练习愉快，加油！",
      },
    },
  },
});
