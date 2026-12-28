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
    slowest: (n: number, time: string) =>
      `Your slowest was question ${n} at ${time}. Taking longer is not a bad thing - it usually means you were working it through.`,
    questionShort: (n: number) => `Q${n}`,
    questionLanguage: "Question language",
    questionLanguageLabels: LANGUAGE_LABELS as Record<QuestionLanguage, string>,
    setCompleted: (got: number, total: number) =>
      `You've completed this set. Marks obtained: ${got} / ${total}`,
    cardOf: (n: number, total: number, marks: number) => `Card ${n} of ${total} · ${marks} marks`,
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
    addPhoto: "Take a photo of your working",
    addAnotherPhoto: "Add another page",
    photoHelp: (max: number) =>
      `Write your working on paper, then take a photo of the whole page (up to ${max} pages). It is cropped and made black and white for you, and you check it before it is sent.`,
    uploadingPhoto: (pct: number) => `Uploading… ${pct}%`,
    removePhoto: "Remove",
    photoUploadFailed: "The photo didn't upload. Check your connection and try again.",
    photoTryAgain: "Try again",
    photoCheckTitle: "Check your photo",
    photoCheckHelp: "Is all your working there, and easy to read?",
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
    yourWorking: "Your working",
    photosRemoved: "Your photos were deleted a month after marking.",
    photoAlt: (n: number) => `Photo ${n} of your working`,
    writtenHelp:
      "Type your answer in your own words - pasting is turned off. Your teacher marks this one, so it will not be graded straight away.",
    submitting: "Submitting...",
    submitAnswer: "Submit answer",

    // Set complete overlay
    setComplete: "Set complete",
    setCompleteTitle: "Set complete!",
    close: "Close",
    marksPct: (pct: number) => `marks · ${pct}%`,
    nice: "Nice!",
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
    slowest: (n: number, time: string) =>
      `用时最长的是第 ${n} 题（${time}）。慢一点不是坏事，通常代表你在认真思考。`,
    questionShort: (n: number) => `Q${n}`,
    questionLanguage: "题目语言",
    questionLanguageLabels: { ms: "BM", en: "BI", both: "双语" },
    setCompleted: (got: number, total: number) => `你已完成这份练习。得分：${got} / ${total}`,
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
    addPhoto: "拍下你的解题过程",
    addAnotherPhoto: "再加一页",
    photoHelp: (max: number) => `先在纸上写出解题过程，再把整页拍下来（最多 ${max} 页）。照片会自动裁剪并变成黑白，你检查过后才会送出。`,
    uploadingPhoto: (pct: number) => `上传中… ${pct}%`,
    removePhoto: "删除",
    photoUploadFailed: "照片没有上传成功。请检查网络后再试。",
    photoTryAgain: "再试一次",
    photoCheckTitle: "检查照片",
    photoCheckHelp: "解题过程都在里面吗？看得清楚吗？",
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
    yourWorking: "你的解题过程",
    photosRemoved: "照片已在批改一个月后删除。",
    photoAlt: (n: number) => `你的解题过程第 ${n} 张`,
    writtenHelp: "请用自己的话作答，不能粘贴。这题由老师批改，所以不会马上有分数。",
    submitting: "正在提交…",
    submitAnswer: "提交答案",

    // Set complete overlay
    setComplete: "练习完成",
    setCompleteTitle: "练习完成！",
    close: "关闭",
    marksPct: (pct: number) => `分 · ${pct}%`,
    nice: "太棒了！",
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
