import { defineText } from "@/lib/i18n";
import type { ReadyWhen } from "@/lib/auto-approve";

// The login page and its companions - forgot password, reset password,
// change password, request an account - and the messages their actions send
// back. Staff use these pages too, before we know who is logging in, so they
// follow the visitor's choice; on the payment site they stay in English.
// Emails sent from these flows stay in English.

export const authText = defineText({
  en: {
    loginTagline: "Log in to pick up where you left off.",
    announcement: "Announcement",
    noAccount: "No account yet?",
    requestOne: "Request one",
    email: "Email",
    password: "Password",
    forgotPassword: "Forgot password?",
    logIn: "Log in",
    loggingIn: "Logging in…",
    invalidLogin: "Invalid email or password.",
    loginLocked: (minutes: number) =>
      `Too many wrong passwords. This account is locked for ${minutes} more minute${minutes === 1 ? "" : "s"} - try again then, or use "Forgot password?".`,

    changePasswordTitle: "Change password",
    // A parent's /account: the name we address them by, then the password.
    myAccountTitle: "My account",
    yourNameTitle: "How should we address you?",
    yourNameHelp: "We use this name in emails and messages to you.",
    addressHint: "For example: Mrs Lim, or Madam Tan Mei Ling. You can change it later.",
    name: "Name",
    saveName: "Save name",
    nameSaved: "Your name is updated.",
    enterYourName: "Enter your name.",
    logInToRename: "Log in again, then try once more.",
    // On first login with a password someone else chose (see /account).
    firstLoginTitle: "Set your own password",
    firstLoginHelp:
      "You logged in with a password you were given. Choose your own to carry on - it can't be the one you were given.",
    givenPassword: "Password you were given",
    // Ends in a space where the language wants one before the name.
    loggedInAs: "Logged in as ",
    withEmail: (email: string) => ` (${email})`,
    fullStop: ".",
    back: "Back",
    currentPassword: "Current password",
    newPassword: "New password",
    newPasswordAgain: "New password again",
    minLength: "At least 8 characters.",
    saving: "Saving…",
    changePassword: "Change password",

    forgotTitle: "Forgot password",
    forgotHelp: "Enter the email you log in with, and we will email you a link to choose a new password.",
    sending: "Sending…",
    emailResetLink: "Email me a reset link",
    backToLogin: "Back to log in",

    resetTitle: "Choose a new password",
    welcomeTitle: "Verify your account",
    welcomeIntro: (name: string) => `Hi ${name}! Your account is approved. Set the password you will log in with to verify it.`,
    // No name yet: the parent gives it on this page.
    welcomeIntroParent: (name: string) =>
      `${name ? `Hi ${name}! ` : ""}Your parent account is ready. Tell us how to address you, and set the password you will log in with to verify it.`,
    passwordAgain: "Password again",
    setMyPassword: "Verify my account",
    welcomeDone: "Your account is verified. Log in with your email and the password you just set.",
    linkWhy: {
      invalid: "This link is not valid. It may have been copied only in part.",
      expired: "This link has expired.",
      used: "This link has already been used, or a newer one has been sent since.",
    } as Record<"invalid" | "expired" | "used", string>,
    askNewLink: "Ask for a new link",
    setNewPassword: "Set new password",

    requestTitle: "Request an account",
    requestHelp:
      "Tell us who you are. Once your teacher approves the request, we will email you a link to verify your account.",
    yourName: "Student's name",
    studentEmail: "Student's email",
    yourCentre: "Your tuition centre",
    chooseCentre: "Choose your centre",
    selectCentre: "Choose the centre you attend.",
    yourGrade: "Year / Form",
    chooseGrade: "Choose year / form",
    selectGrade: "Choose the year / form.",
    requestAccount: "Request an account",
    parentSection: "Parent's details",
    parentHelp: "We email your parent too, so they can follow your progress, and they tell us their name when they set up their account. Use their own email, not yours.",
    parentEmail: "Parent's email",

    // From the actions.
    logInAgain: "Log in again, then change your password.",
    resetSent:
      "If that email belongs to an account, a link to reset the password is on its way. Check the inbox, and the spam folder too.",
    needsMin: (n: number) => `The new password needs at least ${n} characters.`,
    passwordTooLong: "That password is too long.",
    noMatch: "The two new passwords do not match.",
    accountNotFound: "Account not found.",
    currentWrong: "The current password is not right.",
    samePassword: "That is the password you have now. Choose a different one.",
    passwordChanged: "Password changed. Use the new one next time you log in.",
    linkUsed: "This link has already been used. Ask for a new one.",
    linkExpired: "This link has expired. Ask for a new one.",
    linkInvalid: "This link is not valid. Ask for a new one.",
    resetDone: "Your password has been changed. You can log in with it now.",
    enterName: "Enter your name.",
    nameTooLong: "That name is too long.",
    validEmail: "Enter a valid email.",
    validParentEmail: "Enter a valid email for your parent.",
    parentEmailSame: "Your parent's email must be different from yours.",
    requestsFull: "Too many requests are waiting right now, so yours was not sent. Try again tomorrow.",

    // After the request form is sent (RequestSentPanel). Said the same to
    // everyone, whether or not the email already has an account, so nothing
    // here may promise that an email has gone.
    sentTitle: { soon: "Now check your email", morning: "Request sent", teacher: "Request sent" } as Record<ReadyWhen, string>,
    sentWhen: {
      soon: "Your account is usually ready in a few minutes.",
      morning: "Many students asked today, so your account will usually be ready by 9 in the morning.",
      teacher: "Your teacher will look at your request first.",
    } as Record<ReadyWhen, string>,
    sentTo: {
      soon: "The link to set your password goes to:",
      morning: "Once it is ready, the link to set your password goes to:",
      teacher: "Once it is approved, the link to set your password goes to:",
    } as Record<ReadyWhen, string>,
    wrongEmail: "Wrong email? Fill in the form again",
    // The words to look for are the email's own subject and button
    // (studentWelcomeEmail in account-emails.ts): change them together.
    sentSteps: (site: string) => [
      "Open your email app, such as Gmail.",
      `Find "verify your ${site} account". Look in Spam too.`,
      'Tap "Verify your account" and set your password. Then you can log in.',
    ],
    // Each followed by the "Forgot password?" link, then sentHelpEnd.
    sentHelp: {
      soon: "No email after 10 minutes, or asked before? Get a new link here: ",
      morning: "Asked before? Your account may be ready already. Get a new link here: ",
      teacher: "Asked before? Your account may be ready already. Get a new link here: ",
    } as Record<ReadyWhen, string>,
    sentHelpEnd: { soon: " Still nothing? Tell your teacher.", morning: "", teacher: "" } as Record<ReadyWhen, string>,
  },
  zh: {
    loginTagline: "登录，继续上次的进度。",
    announcement: "公告",
    noAccount: "还没有账号？",
    requestOne: "申请账号",
    email: "电邮",
    password: "密码",
    forgotPassword: "忘记密码？",
    logIn: "登录",
    loggingIn: "正在登录…",
    invalidLogin: "电邮或密码不正确。",
    loginLocked: (minutes: number) =>
      `密码错误次数太多，此账号已锁定，请在 ${minutes} 分钟后再试，或使用“忘记密码？”。`,

    changePasswordTitle: "修改密码",
    myAccountTitle: "我的账号",
    yourNameTitle: "我们该怎么称呼你？",
    yourNameHelp: "我们会在电邮和讯息中用这个名字称呼你。",
    addressHint: "例如：林太太、陈美玲女士。以后可以再修改。",
    name: "姓名",
    saveName: "保存姓名",
    nameSaved: "你的姓名已更新。",
    enterYourName: "请输入你的姓名。",
    logInToRename: "请重新登录后再试一次。",
    firstLoginTitle: "设定你自己的密码",
    firstLoginHelp: "你是用别人给你的密码登录的。请设定你自己的密码才能继续，不能和原来给你的密码一样。",
    givenPassword: "别人给你的密码",
    loggedInAs: "已登录：",
    withEmail: (email: string) => `（${email}）`,
    fullStop: "",
    back: "返回",
    currentPassword: "当前密码",
    newPassword: "新密码",
    newPasswordAgain: "再次输入新密码",
    minLength: "至少 8 个字符。",
    saving: "正在保存…",
    changePassword: "修改密码",

    forgotTitle: "忘记密码",
    forgotHelp: "输入你登录用的电邮，我们会寄一个链接给你设定新密码。",
    sending: "正在发送…",
    emailResetLink: "寄重设链接给我",
    backToLogin: "返回登录",

    resetTitle: "设定新密码",
    welcomeTitle: "验证你的账号",
    welcomeIntro: (name: string) => `${name}，你好！你的账号已获批准，请设定登录用的密码来完成验证。`,
    welcomeIntroParent: (name: string) => `${name ? `${name}，你好！` : ""}你的家长账号已开通。请告诉我们怎么称呼你，并设定登录用的密码来完成验证。`,
    passwordAgain: "再次输入密码",
    setMyPassword: "验证账号",
    welcomeDone: "账号已验证。请用你的电邮和刚设定的密码登录。",
    linkWhy: {
      invalid: "这个链接无效，可能只复制了一部分。",
      expired: "这个链接已过期。",
      used: "这个链接已经用过了，或者之后又寄出了新的链接。",
    },
    askNewLink: "重新申请链接",
    setNewPassword: "设定新密码",

    requestTitle: "申请账号",
    requestHelp: "告诉我们你是谁。老师批准申请后，我们会寄一个验证账号的链接到这个电邮。",
    yourName: "学生姓名",
    studentEmail: "学生电邮",
    yourCentre: "你的补习中心",
    chooseCentre: "选择你的补习中心",
    selectCentre: "请选择你上课的补习中心。",
    yourGrade: "年级（Year / Form）",
    chooseGrade: "选择年级",
    selectGrade: "请选择年级。",
    requestAccount: "申请账号",
    parentSection: "家长资料",
    parentHelp: "我们也会寄电邮给你的家长，让他们可以关注你的进度；家长设定账号时会告诉我们怎么称呼他们。请填家长自己的电邮，不是你的。",
    parentEmail: "家长电邮",

    logInAgain: "请重新登录，再修改密码。",
    resetSent: "如果这个电邮有对应的账号，重设密码的链接已经寄出。请查看收件箱，也别忘了看看垃圾邮件。",
    needsMin: (n: number) => `新密码至少需要 ${n} 个字符。`,
    passwordTooLong: "这个密码太长了。",
    noMatch: "两次输入的新密码不一样。",
    accountNotFound: "找不到这个账号。",
    currentWrong: "当前密码不正确。",
    samePassword: "这就是你现在的密码，请换一个。",
    passwordChanged: "密码已修改。下次登录请用新密码。",
    linkUsed: "这个链接已经用过了，请重新申请。",
    linkExpired: "这个链接已过期，请重新申请。",
    linkInvalid: "这个链接无效，请重新申请。",
    resetDone: "密码已修改，现在可以用新密码登录了。",
    enterName: "请输入你的名字。",
    nameTooLong: "这个名字太长了。",
    validEmail: "请输入有效的电邮。",
    validParentEmail: "请输入家长的有效电邮。",
    parentEmailSame: "家长的电邮不能和你的一样。",
    requestsFull: "目前等待批准的申请太多，你的申请没有送出。请明天再试。",

    sentTitle: { soon: "现在请查看你的电邮", morning: "申请已送出", teacher: "申请已送出" },
    sentWhen: {
      soon: "你的账号通常几分钟内就会开通。",
      morning: "今天申请的学生很多，你的账号通常会在早上 9 点前开通。",
      teacher: "老师会先查看你的申请。",
    },
    sentTo: {
      soon: "设定密码的链接会寄到：",
      morning: "开通后，设定密码的链接会寄到：",
      teacher: "批准后，设定密码的链接会寄到：",
    },
    wrongEmail: "电邮填错了？重新填写",
    // In English inside, as the email is.
    sentSteps: (site: string) => [
      "打开你的电邮 App，例如 Gmail。",
      `找标题有“verify your ${site} account”的电邮，也要看看垃圾邮件（Spam）。`,
      "按“Verify your account”，设定好密码就可以登录。",
    ],
    sentHelp: {
      soon: "等了 10 分钟还没收到，或者以前申请过？请在这里重新拿链接：",
      morning: "以前申请过？你的账号可能已经开通，请在这里重新拿链接：",
      teacher: "以前申请过？你的账号可能已经开通，请在这里重新拿链接：",
    },
    sentHelpEnd: { soon: " 还是没有？请告诉老师。", morning: "", teacher: "" },
  },
});
