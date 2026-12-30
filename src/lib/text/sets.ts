import { defineText } from "@/lib/i18n";
import { LANGUAGE_LABELS, type QuestionLanguage } from "@/lib/bilingual";

// Working through question sets: the set list, a set's flashcard deck and its
// answer form, the end-of-set celebration, and what submitting an answer says
// back. Question content, set titles and subject names are never translated.

/** Seconds as "1m 20s", or "45s" under a minute. */
function humanTimeEn(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem === 0 ? `${m}m` : `${m}m ${rem}s`;
}

/** Seconds as "1分20秒", or "45秒" under a minute. */
function humanTimeZh(seconds: number) {
  if (seconds < 60) return `${seconds}秒`;
  const m = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem === 0 ? `${m}分钟` : `${m}分${rem}秒`;
}

export const setsText = defineText({
  en: {
    // Set list
    backHome: "Home",
    questionSets: "Question sets",
    notSetUp:
      "Your grade and subjects haven't been set yet. Ask your teacher to set them before you can see your question sets.",
    all: "All",
    joinSubjects: (names: string[]) => names.join(", "),
    setSummary: (questions: number, marks: number) =>
      `${questions} question${questions === 1 ? "" : "s"} · ${marks} marks total`,
    marksOf: (got: number, total: number) => `${got} / ${total} marks`,
    answeredOf: (answered: number, total: number) => `${answered} / ${total} answered`,
    noSets: (grade: string, subjects: string) =>
      `No question sets yet for ${grade} ${subjects}. Check back soon.`,
    notReleasedBadge: "🔒 Not released yet",
    mySets: "My sets",
    continueTitle: "Continue",
    subjectsTitle: "Subjects",
    setsCount: (done: number, total: number) => `${done} / ${total} sets`,
    startBadge: "Start",
    toDo: (n: number) => `${n} to do`,
    allDone: "All done",
    nothingYet: "Nothing open yet",
    chapterDone: (done: number, open: number) => `${done} of ${open} done`,
    moreSoon: (n: number) => `${n} more coming soon`,
    comingSoon: "Coming soon",
    comingSoonHelp: "Your teacher opens these later.",
    setsTotal: (n: number) => `${n} set${n === 1 ? "" : "s"}`,
    aboutSet: "About this set",
    dueTitle: "Deadlines",
    due: (when: string) => `Due ${when}`,
    overdue: (when: string) => `Overdue · was due ${when}`,
    overdueHelp: "You can still finish it. Your teacher will see the answers as late.",
    paper1: "Paper 1",
    paper2: "Paper 2",
    mcq: "MCQ",
    subjective: "Subjective",
    section: (s: string) => `Bahagian ${s}`,

    // One set
    allSubjectSets: (subject: string) => `All ${subject} sets`,
    relatedSimulation: "Related simulation",
    noQuestions: "No questions in this set yet.",
    notReleasedYet:
      "Your teacher hasn't released this set yet. You can start on it once it is released.",

    // Flashcard deck
    resultMessages: {
      PENDING: () => "Your answer has been submitted and is awaiting teacher review.",
      CORRECT: (marks: number) => `Correct! You earned ${marks} marks.`,
      INCORRECT: () => "That wasn't correct. No marks were awarded.",
      APPROVED: (marks: number) => `Approved! You earned ${marks} marks.`,
      REJECTED: () => "Your answer wasn't approved. No marks were awarded.",
    },
    humanTime: humanTimeEn,
    timingSummary: (total: string, average: string) =>
      `How long you took · ${total} in total, ${average} on average`,
    slowest: (n: string, time: string) =>
      `Your slowest was question ${n} at ${time}. Taking longer is not a bad thing - it usually means you were working it through.`,
    questionShort: (n: string) => `Q${n}`,
    questionLanguage: "Question language",
    questionLanguageLabels: LANGUAGE_LABELS as Record<QuestionLanguage, string>,
    setCompleted: (got: number, total: number) =>
      `You've completed this set. Marks obtained: ${got} / ${total}`,
    setSent: (waiting: number, answers: number, got: number) =>
      waiting === answers
        ? "You've sent every answer. Your teacher will mark them."
        : `You've sent every answer. Marks so far: ${got}. Still waiting for your teacher: ${waiting}.`,
    cardOf: (n: number, total: number, marks: number) => `Card ${n} of ${total} · ${marks} mark${marks === 1 ? "" : "s"}`,
    diagramAlt: "Diagram for this question",
    betaHint: "A new kind of question, still being tried out. Tell your teacher if something looks wrong.",
    correctAnswer: "Correct answer:",
    takeYourTime: "Take your time reading this — press Next when you're ready.",
    previous: "Previous",
    next: "Next",
    answerFirst: "Answer this question first, then Next opens.",
    lastCard: "This is the last question.",
    enlarge: "Tap to enlarge",
    closePicture: "Close",
    zoomIn: "Bigger",
    zoomOut: "Fit to screen",
    pickHere: "Your answer",

    // Answer form
    typeYourAnswer: "Type your answer",
    typeFinalAnswer: "Type your final answer",
    addAnotherPhoto: "Add another page",
    uploadingPhoto: (pct: number) => `Uploading… ${pct}%`,
    removePhoto: "Remove",
    photoUploadFailed: {
      connection: "The photo didn't upload. Check your connection and try again.",
      login: "You've been logged out, so the photo didn't upload. Log in again in another tab, then try again here.",
      portal: "The portal couldn't save your photo. It's not your connection. Try again in a little while, and tell your teacher if it keeps happening.",
    },
    photoTryAgain: "Try again",
    photoCheckTitle: "Check your photo",
    photoCheckHelp: "Are all your answers there, and easy to read?",
    photoNoPage: "We couldn't find the edges of your page, so the whole photo is kept.",
    photoCleaning: "Cropping your photo…",
    photoUnreadable: "This photo couldn't be opened. Take it again, or choose a different one.",
    photoUse: "Use this photo",
    photoRetake: "Take again",
    photoFixCrop: "Fix the crop",
    photoTurn: "Turn",
    photoDarker: "Darker writing",
    photoCropTitle: "Fix the crop",
    photoCropHelp: "Drag the four dots to the corners of your page.",
    photoCropCrossed: "The corners have crossed over. Pull them apart a little.",
    photoWhole: "Whole photo",
    photoCropDone: "Done",
    photoCropCancel: "Cancel",
    photoCorner: (n: number) => ["Top left corner", "Top right corner", "Bottom right corner", "Bottom left corner"][n],
    photosRemoved: "Your photos were deleted a month after marking.",
    photoAlt: (n: number) => `Photo ${n} of your answers`,
    // A written question: on paper, or typed
    questionsNav: "Questions",
    questionN: (n: number) => `Question ${n}`,
    questionSent: (n: number) => `Question ${n}, sent`,
    marksN: (n: number) => `${n} mark${n === 1 ? "" : "s"}`,
    recommended: "Recommended",
    paperTitle: "Answer on paper, then take a photo",
    paperHelp: (max: number) =>
      `Write all your answers on paper, with (a), (b)(i) and so on beside each one. Then take a photo of the page, up to ${max} pages. You check it before it is sent.`,
    paperHelpOne: (max: number) =>
      `Write your answer on paper, then take a photo of the page, up to ${max} pages. You check it before it is sent.`,
    example: "Example",
    exampleRules: ["One question on each photo", "(a), (b)(i) and so on in the margin", "A blank line between parts"],
    exampleRuleOne: "Only this question on the photo",
    seeBigger: "See it bigger",
    exampleTitle: "How to take your photo",
    likeThis: "Like this",
    notLikeThis: "Not like this",
    exampleWrong: "Two questions on one photo, and no (a) or (b). Your teacher can't tell which answer is which.",
    takeAnswerPhoto: "Take a photo of your answers",
    takePhoto: "Take a photo",
    doneWriting: "Finished writing?",
    onComputer: "On a computer? Open this question on your phone to take the photo, or choose a picture you already have.",
    typeInstead: "I'd rather type my answers",
    paperInstead: "Answer on paper instead",
    typeThisPart: "Type this part instead",
    paperOnly: "Show your working on paper for this part.",
    diagram: "Diagram",
    partsReady: (n: number, total: number) => `${n} of ${total} ready`,
    savedHere: "Saved on this device",
    checkAndSend: "Check & send",
    nothingYetToSend: "Take a photo of your answers first, or type one.",
    sendTitle: (n: number) => `Send Question ${n}?`,
    tickOnPaper: (pages: number) =>
      `Keep a tick on each part that is on your ${pages === 1 ? "photo" : `${pages} photos`}.`,
    cantChange: "You can't change an answer after you send it.",
    partTyped: "Typed",
    partOnPaper: "On your photo",
    partNotOnPaper: "Not on your photo",
    partEmpty: "Empty",
    partNeedsPhoto: "Needs a photo of your working",
    partNeedsText: "Type your final answer too",
    goToPart: "Go to it",
    goBack: "Go back",
    sending: "Sending...",
    sendAnswers: (n: number) => `Send ${n} answer${n === 1 ? "" : "s"}`,
    restStaysOpen: (n: number) =>
      n === 1 ? "1 part stays open for you to send later." : `${n} parts stay open for you to send later.`,
    sendFailed: "That didn't go through. Your answers are still here, so check your connection and try again.",
    waitingForTeacher: "Waiting for your teacher",
    yourPaper: "Your answers on paper",
    yourAnswer: "Your answer",
    onYourPaper: "On your photo above.",
    modelAnswer: "Model answer",

    submitting: "Submitting...",
    submitAnswer: "Submit answer",

    // Set complete overlay
    setComplete: "Set complete",
    setCompleteTitle: "Set complete!",
    close: "Close",
    marksPct: (pct: number) => `marks · ${pct}%`,
    nice: "Nice!",
    praiseSent: "Every answer is sent. You'll see your marks here once your teacher has marked them.",
    waitingForMarks: (n: number) => `${n} answer${n === 1 ? "" : "s"} waiting for marks`,
    // Grading bands, so the message matches how the student actually did
    // instead of cheering identically for 10% and 100%.
    praise: (pct: number): string => {
      if (pct === 100) return "Perfect score! Every single one correct.";
      if (pct >= 80) return "Brilliant work — that's a strong result.";
      if (pct >= 50) return "Nice going! Review the ones you missed and you'll climb higher.";
      return "Set finished! Go over the answers you missed — that's where the marks are.";
    },

    // What submitting an answer can say back
    mustLogIn: "You must be logged in.",
    questionUnavailable: "This question is not available.",
    setNotReleased: "This set hasn't been released yet.",
    selectAnswer: "Select an answer.",
    invalidChoice: "Invalid choice.",
    alreadyAnswered: "You have already answered this question.",
    enterAnswer: "Enter an answer.",
    otherSets: "Other sets",
    teacherComment: "Teacher's comment",
    comment: "Comment",
    byAi: "Marked by AI. If it looks wrong, ask your teacher to check it.",
    addPhotoFirst: "Add a photo of your working first.",
    photoProblem: "One of your photos couldn't be used. Remove it and take it again.",
  },
  zh: {
    // Set list
    backHome: "首页",
    questionSets: "练习",
    notSetUp: "你的年级和科目还没有设定。请先让老师帮你设定，才能看到你的练习。",
    all: "全部",
    joinSubjects: (names: string[]) => names.join("、"),
    setSummary: (questions: number, marks: number) => `${questions} 题 · 共 ${marks} 分`,
    marksOf: (got: number, total: number) => `${got} / ${total} 分`,
    answeredOf: (answered: number, total: number) => `已答 ${answered} / ${total}`,
    noSets: (grade: string, subjects: string) =>
      `${grade} ${subjects} 暂时还没有练习，请迟些再来看看。`,
    notReleasedBadge: "🔒 尚未开放",
    mySets: "我的练习",
    continueTitle: "继续",
    subjectsTitle: "科目",
    setsCount: (done: number, total: number) => `${done} / ${total} 套`,
    startBadge: "开始",
    toDo: (n: number) => `还有 ${n} 套`,
    allDone: "全部完成",
    nothingYet: "还没有开放",
    chapterDone: (done: number, open: number) => `已完成 ${done}/${open} 套`,
    moreSoon: (n: number) => `还有 ${n} 套即将开放`,
    comingSoon: "即将开放",
    comingSoonHelp: "老师之后会开放这些练习。",
    setsTotal: (n: number) => `${n} 套`,
    aboutSet: "关于这套练习",
    dueTitle: "截止日期",
    due: (when: string) => `截止：${when}`,
    overdue: (when: string) => `已逾期 · 截止：${when}`,
    overdueHelp: "你仍然可以完成它，但老师会看到这些答案是迟交的。",
    paper1: "试卷一",
    paper2: "试卷二",
    mcq: "选择题",
    subjective: "主观题",
    section: (s: string) => `Bahagian ${s}`,

    // One set
    allSubjectSets: (subject: string) => `所有 ${subject} 练习`,
    relatedSimulation: "相关模拟实验",
    noQuestions: "这份练习还没有题目。",
    notReleasedYet: "老师还没有开放这份练习，开放后就可以开始作答。",

    // Flashcard deck
    resultMessages: {
      PENDING: () => "你的答案已提交，等待老师批改。",
      CORRECT: (marks: number) => `答对了！你得了 ${marks} 分。`,
      INCORRECT: () => "答错了，这题没有得分。",
      APPROVED: (marks: number) => `已通过！你得了 ${marks} 分。`,
      REJECTED: () => "你的答案未通过，这题没有得分。",
    },
    humanTime: humanTimeZh,
    timingSummary: (total: string, average: string) =>
      `作答用时 · 共 ${total}，平均每题 ${average}`,
    slowest: (n: string, time: string) =>
      `用时最长的是第 ${n} 题（${time}）。慢一点不是坏事，通常代表你在认真思考。`,
    questionShort: (n: string) => `Q${n}`,
    questionLanguage: "题目语言",
    questionLanguageLabels: { ms: "BM", en: "BI", both: "双语" },
    setCompleted: (got: number, total: number) => `你已完成这份练习。得分：${got} / ${total}`,
    setSent: (waiting: number, answers: number, got: number) =>
      waiting === answers
        ? "你已提交全部答案，等待老师批改。"
        : `你已提交全部答案。目前得 ${got} 分，还有 ${waiting} 个答案等待批改。`,
    cardOf: (n: number, total: number, marks: number) => `题卡 ${n} / ${total} · ${marks} 分`,
    diagramAlt: "本题附图",
    betaHint: "新题型，仍在试用中。如果有什么不对劲，请告诉老师。",
    correctAnswer: "正确答案：",
    takeYourTime: "慢慢看清楚，准备好了再按「下一题」。",
    previous: "上一题",
    next: "下一题",
    answerFirst: "先回答这一题，才能按「下一题」。",
    lastCard: "这是最后一题。",
    enlarge: "点一下放大",
    closePicture: "关闭",
    zoomIn: "再放大",
    zoomOut: "适合屏幕",
    pickHere: "你的答案",

    // Answer form
    typeYourAnswer: "输入你的答案",
    typeFinalAnswer: "输入你的最终答案",
    addAnotherPhoto: "再加一页",
    uploadingPhoto: (pct: number) => `上传中… ${pct}%`,
    removePhoto: "删除",
    photoUploadFailed: {
      connection: "照片没有上传成功。请检查网络后再试。",
      login: "你已经登出，所以照片没有上传。请在另一个分页重新登录，再回来这里再试一次。",
      portal: "系统没能保存你的照片，不是你的网络问题。请过一会儿再试；如果一直这样，请告诉老师。",
    },
    photoTryAgain: "再试一次",
    photoCheckTitle: "检查照片",
    photoCheckHelp: "答案都在里面吗？看得清楚吗？",
    photoNoPage: "找不到纸的边缘，所以保留了整张照片。",
    photoCleaning: "正在裁剪照片…",
    photoUnreadable: "这张照片打不开。请重新拍，或选另一张。",
    photoUse: "用这张照片",
    photoRetake: "重新拍",
    photoFixCrop: "调整裁剪",
    photoTurn: "旋转",
    photoDarker: "字迹加深",
    photoCropTitle: "调整裁剪",
    photoCropHelp: "把四个圆点拖到纸的四个角。",
    photoCropCrossed: "四个点交叉了，请拉开一点。",
    photoWhole: "整张照片",
    photoCropDone: "完成",
    photoCropCancel: "取消",
    photoCorner: (n: number) => ["左上角", "右上角", "右下角", "左下角"][n],
    photosRemoved: "照片已在批改一个月后删除。",
    photoAlt: (n: number) => `你的答案第 ${n} 张照片`,
    // A written question: on paper, or typed
    questionsNav: "题目",
    questionN: (n: number) => `第 ${n} 题`,
    questionSent: (n: number) => `第 ${n} 题，已提交`,
    marksN: (n: number) => `${n} 分`,
    recommended: "推荐",
    paperTitle: "写在纸上，再拍照",
    paperHelp: (max: number) =>
      `把所有答案写在纸上，每个答案旁边写上 (a)、(b)(i) 等题号，再把整页拍下来（最多 ${max} 页）。你检查过后才会送出。`,
    paperHelpOne: (max: number) => `把答案写在纸上，再把整页拍下来（最多 ${max} 页）。你检查过后才会送出。`,
    example: "照片示范",
    exampleRules: ["一张照片，一道题", "左边写上 (a)、(b)(i) 等题号", "每小题之间空一行"],
    exampleRuleOne: "照片里只有这一题",
    seeBigger: "看大图",
    exampleTitle: "怎样拍照",
    likeThis: "这样拍",
    notLikeThis: "不要这样拍",
    exampleWrong: "一张照片里有两道题，也没有写 (a)、(b)。老师看不出哪个答案是哪一题。",
    takeAnswerPhoto: "拍下你的答案",
    takePhoto: "拍照",
    doneWriting: "写好了吗？",
    onComputer: "正在用电脑？请用手机打开这一题来拍照，或选一张已经拍好的照片。",
    typeInstead: "我想打字作答",
    paperInstead: "改为写在纸上",
    typeThisPart: "这一题改为打字",
    paperOnly: "这一题请在纸上写出解题过程。",
    diagram: "附图",
    partsReady: (n: number, total: number) => `${total} 题中 ${n} 题已准备好`,
    savedHere: "已保存在这台设备",
    checkAndSend: "检查并提交",
    nothingYetToSend: "请先拍下你的答案，或打字作答。",
    sendTitle: (n: number) => `提交第 ${n} 题？`,
    tickOnPaper: () => "照片里有的题目，请保留打勾。",
    cantChange: "提交后就不能再更改答案。",
    partTyped: "已打字",
    partOnPaper: "在照片里",
    partNotOnPaper: "不在照片里",
    partEmpty: "还没作答",
    partNeedsPhoto: "需要拍下解题过程",
    partNeedsText: "还需要输入最终答案",
    goToPart: "去作答",
    goBack: "返回",
    sending: "正在提交…",
    sendAnswers: (n: number) => `提交 ${n} 个答案`,
    restStaysOpen: (n: number) => `还有 ${n} 题没提交，之后可以再交。`,
    sendFailed: "没有提交成功。你的答案还在，请检查网络后再试。",
    waitingForTeacher: "等待老师批改",
    yourPaper: "你写在纸上的答案",
    yourAnswer: "你的答案",
    onYourPaper: "在上面的照片里。",
    modelAnswer: "参考答案",

    submitting: "正在提交…",
    submitAnswer: "提交答案",

    // Set complete overlay
    setComplete: "练习完成",
    setCompleteTitle: "练习完成！",
    close: "关闭",
    marksPct: (pct: number) => `分 · ${pct}%`,
    nice: "太棒了！",
    praiseSent: "全部答案已提交。老师批改后，你会在这里看到分数。",
    waitingForMarks: (n: number) => `${n} 个答案等待批改`,
    praise: (pct: number): string => {
      if (pct === 100) return "满分！每一题都答对了。";
      if (pct >= 80) return "非常棒，这是很好的成绩！";
      if (pct >= 50) return "做得不错！复习一下答错的题目，下次会更高分。";
      return "练习完成！把答错的题目再看一遍，分数就藏在那里。";
    },

    // What submitting an answer can say back
    mustLogIn: "请先登录。",
    questionUnavailable: "这道题目目前无法作答。",
    setNotReleased: "这份练习还没有开放。",
    selectAnswer: "请选择一个答案。",
    invalidChoice: "选项无效。",
    alreadyAnswered: "你已经回答过这一题了。",
    enterAnswer: "请输入答案。",
    otherSets: "其他练习",
    teacherComment: "老师的评语",
    comment: "评语",
    byAi: "由 AI 批改。如果觉得有错，请老师再看一次。",
    addPhotoFirst: "请先拍下你的解题过程。",
    photoProblem: "有一张照片无法使用。请删除后重新拍。",
  },
});
