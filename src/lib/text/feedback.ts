import { defineText } from "@/lib/i18n";
import { FEEDBACK_CLOSED_ERROR, withTeacher } from "@/lib/feedback";
import type { BrandKey } from "@/lib/brand";
import type { UiLang } from "@/lib/i18n";

// The student's feedback page (/dashboard/feedback): the form, the list of
// what they have sent, and the messages sending can come back with.
//
// The credit line ("Aisyah, Form 2", "Anonymous student") is what the public
// website and the admin's export print, so it stays as stored in both
// languages - only the words around it are translated here. The questions
// themselves are the admin's, worded in both languages on each question.
//
// {teacher}, {Teacher} and {website} are filled in for the student's brand by
// feedbackTextFor: Mr Tan's students read 'Mr Tan', YH Ideal Academy's
// 'your teacher'. Read the text through it, not straight from feedbackText.

export const feedbackText = defineText({
  en: {
    title: "Feedback",
    intro: "Got an idea, a suggestion, or something to say about the classes or this portal? Tell {teacher} here.",
    closed: FEEDBACK_CLOSED_ERROR,
    sentHeading: "What you've sent",
    nothingYet: "Nothing yet.",
    readByTeacher: "Read by {teacher}",
    wouldRecommend: "Would recommend {teacher}",
    wouldNotRecommend: "Would not recommend {teacher}",
    mayBeQuoted: (credit: string) => `May be quoted on the website as “${credit}”`,
    notForWebsite: "Private, only {teacher} reads it",
    status: { SEEN: "Seen", TRYING: "Will try", DONE: "Done" },
    replied: (date: string) => `{Teacher} replied · ${date}`,
    newReplies: (n: number) =>
      n === 1 ? "{Teacher} replied to your feedback" : `{Teacher} replied to ${n} of your messages`,
    seeReply: "See the reply",

    optional: "(optional)",
    starsLabel: (n: number) => `${n} star${n === 1 ? "" : "s"}`,
    yes: "Yes",
    no: "No",
    howShare: "Can we share this?",
    keepPrivate: "Keep it private",
    keepPrivateNote: "only {teacher} reads it",
    partName: "Share it with my name partly hidden",
    dontName: "Share it, don't name me",
    quoteNotice:
      "A shared message may go on {website}, which anyone can read. Changed your mind later? Press \"Don't quote this\" next to the message on this page.",
    shownAs: "It would be shown as:",
    send: "Send",
    sending: "Sending…",
    limitReached: "You've sent the most for today. Thank you! Come back tomorrow.",
    canSendMore: (n: number) => `You can send ${n} more today.`,
    stopConfirm: "Stop {teacher} quoting this message? You can't turn it back on for this one.",
    saving: "Saving…",
    dontQuote: "Don't quote this",

    // Sending: the action and sendFeedback's checks.
    needLogin: "You need to be logged in to send feedback.",
    studentsOnly: "Feedback is for students only.",
    notReady: "The feedback form isn't ready yet. Please check back later.",
    answerRequired: (question: string) => `Please answer “${question}”.`,
    answerTooLong: (question: string, n: number) => `Keep your answer to “${question}” under ${n} characters.`,
    chooseOne: (question: string) => `Choose one of the options for “${question}”.`,
    minMessage: (n: number) => `Write at least ${n} characters in your message.`,
    nameTooLong: "That name is too long.",
    chooseStars: "Choose 1 to 5 stars.",
    yesOrNo: "Answer yes or no.",
    chooseCredit: "Choose how you'd like to be named.",
    typeShortName: "Type the name you'd like shown.",
    dailyLimit: (n: number) =>
      `You've sent ${n} messages in the last 24 hours. Thank you! Please send the next one tomorrow.`,
    sent: "Sent - thank you! {Teacher} reads every message.",
    sentPrivate: "Sent - thank you! Only {teacher} will read it.",
  },
  zh: {
    title: "意见反馈",
    intro: "对课堂或这个平台有什么想法或建议？有什么话想告诉{teacher}的，欢迎在这里留下！",
    closed: "意见反馈暂时关闭，请稍后再来看看。",
    sentHeading: "你发送过的",
    nothingYet: "还没有。",
    readByTeacher: "{teacher}已读",
    wouldRecommend: "会推荐{teacher}",
    wouldNotRecommend: "不会推荐{teacher}",
    mayBeQuoted: (credit: string) => `可在网站上引用，署名为“${credit}”`,
    notForWebsite: "私密，只有{teacher}会看",
    status: { SEEN: "已看", TRYING: "会尝试", DONE: "已完成" },
    replied: (date: string) => `{Teacher}回复了 · ${date}`,
    newReplies: (n: number) => (n === 1 ? "{teacher}回复了你的反馈" : `{teacher}回复了你的 ${n} 条留言`),
    seeReply: "看看回复",

    optional: "（可选）",
    starsLabel: (n: number) => `${n} 星`,
    yes: "是",
    no: "否",
    howShare: "可以分享这条留言吗？",
    keepPrivate: "保持私密",
    keepPrivateNote: "只有{teacher}会看",
    partName: "分享，名字部分隐藏",
    dontName: "分享，不要署名",
    quoteNotice: "分享的留言可能会放在{website}上，网站是公开的，任何人都看得到。之后改变主意了？在这个页面按留言旁边的“不要引用”就可以。",
    shownAs: "会显示为：",
    send: "发送",
    sending: "正在发送…",
    limitReached: "今天已经发送到上限了，谢谢你！明天再来吧。",
    canSendMore: (n: number) => `今天还可以发送 ${n} 条。`,
    stopConfirm: "确定不让{teacher}引用这条留言吗？这条留言之后不能再开启引用。",
    saving: "正在保存…",
    dontQuote: "不要引用",

    needLogin: "请先登录，再发送意见反馈。",
    studentsOnly: "意见反馈只限学生使用。",
    notReady: "意见反馈还没准备好，请稍后再来看看。",
    answerRequired: (question: string) => `请回答“${question}”。`,
    answerTooLong: (question: string, n: number) => `“${question}”的回答请不要超过 ${n} 个字。`,
    chooseOne: (question: string) => `请为“${question}”选择一个选项。`,
    minMessage: (n: number) => `留言请至少写 ${n} 个字。`,
    nameTooLong: "这个名字太长了。",
    chooseStars: "请选择 1 到 5 星。",
    yesOrNo: "请回答是或否。",
    chooseCredit: "请选择要怎么署名。",
    typeShortName: "请输入要显示的名字。",
    dailyLimit: (n: number) => `你在过去 24 小时内已经发送了 ${n} 条留言，谢谢你！下一条请明天再发送。`,
    sent: "已发送，谢谢你！每一条留言{teacher}都会看。",
    sentPrivate: "已发送，谢谢你！只有{teacher}会看到。",
  },
});

type FeedbackText = (typeof feedbackText)["en"];

/** Fills {teacher}, {Teacher} and {website} in a string, a function's result, or each value of an object. */
function fill<T>(v: T, lang: UiLang, brand: BrandKey): T {
  if (typeof v === "string") return withTeacher(v, lang, brand) as T;
  if (typeof v === "function") {
    return ((...args: unknown[]) => fill((v as (...a: unknown[]) => unknown)(...args), lang, brand)) as T;
  }
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x, lang, brand)])) as T;
  }
  return v;
}

const filled = new Map<string, FeedbackText>();

/** The feedback page's text in this language, worded for this brand's students. */
export function feedbackTextFor(lang: UiLang, brand: BrandKey): FeedbackText {
  const key = `${lang}:${brand}`;
  let t = filled.get(key);
  if (!t) {
    t = fill(feedbackText[lang], lang, brand);
    filled.set(key, t);
  }
  return t;
}
