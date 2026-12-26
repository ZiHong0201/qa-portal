import { defineText } from "@/lib/i18n";

// Pop-ups on the student's phone: the message itself (lib/push.server.ts), and
// the banner and switch that turn them on (components/push-notices).
export const pushText = defineText({
  en: {
    oneTitle: (subject: string) => `📚 New ${subject} set`,
    manyTitle: (n: number) => `📚 ${n} new sets for you`,
    manyBody: (title: string) => `Latest: ${title}`,
    bannerTitle: "Get a pop-up when a new set is released",
    turnOn: "Turn on",
    turningOn: "Turning on…",
    notNow: "Not now",
    switchTitle: "Pop-up notifications",
    on: "On for this device. We'll tell you when a new set is released.",
    off: "Get a pop-up on this device when a new set is released.",
    turnOff: "Turn off",
    blocked: "Blocked on this device. Allow notifications for this site in your phone or browser settings, then come back here.",
    iphone: "On an iPhone, first add the portal to your home screen: in Safari tap Share, then Add to Home Screen. Open it from there and come back to this page.",
    failed: "That didn't work. Check your internet and try again.",
  },
  zh: {
    oneTitle: (subject: string) => `📚 新的 ${subject} 练习`,
    manyTitle: (n: number) => `📚 有 ${n} 份新练习`,
    manyBody: (title: string) => `最新：${title}`,
    bannerTitle: "有新练习时，手机弹出通知",
    turnOn: "开启",
    turningOn: "开启中…",
    notNow: "以后再说",
    switchTitle: "弹出通知",
    on: "这台设备已开启。有新练习时会通知你。",
    off: "有新练习时，在这台设备弹出通知。",
    turnOff: "关闭",
    blocked: "这台设备已禁止通知。请到手机或浏览器设置里允许本网站的通知，再回到这里。",
    iphone: "iPhone 要先把平台加到主屏幕：在 Safari 点「分享」，再点「添加到主屏幕」。从主屏幕打开后，再回到这一页。",
    failed: "没有成功。请检查网络后再试。",
  },
});
