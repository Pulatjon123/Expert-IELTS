import type { Locale } from "./i18n/dict";

export type SpinTab = "part1" | "part2" | "part3" | "writing";

/** One thing the reel can land on. */
export interface SpinItem {
  key: string;
  text: string;
  /** Part 2: "You should say" points. */
  bullets?: string[];
  /** Small label above the question (topic, task). */
  label: string;
  /** Where "practise with AI feedback" goes: a speaking topic or a writing question. */
  topicId?: string;
  questionId?: string;
  task?: "TASK1" | "TASK2";
  hasVisual?: boolean;
  /** Writing: reading text for the preparation screen (null = not written yet). */
  article?: string | null;
}

export interface SpinText {
  section: string;
  prepTime: string;
  preparing: string;
  reading: string;
  notes: string;
  notesPlaceholder: string;
  skipToWriting: string;
  close: string;
  noArticle: string;
  loadingArticle: string;
  prepOver: string;
  startWriting: string;
  generate: string;
  generateHint: string;
  title: string;
  subtitle: string;
  tabs: Record<SpinTab, string>;
  empty: string;
  press: string;
  spin: string;
  spinAgain: string;
  mute: string;
  unmute: string;
  youShouldSay: string;
  answerTime: string;
  planTime: string;
  writeTime: string;
  seconds: string;
  minutes: string;
  start: Record<SpinTab, string>;
  phase: { plan: string; speak: string; answer: string; write: string; done: string };
  stop: string;
  practise: string;
  visualNote: string;
  doneNote: string;
}

const en: SpinText = {
  section: "New AI question",
  prepTime: "Preparation time",
  preparing: "Preparing",
  reading: "Reading",
  notes: "Your notes",
  notesPlaceholder: "Jot down ideas, vocabulary, structure…",
  skipToWriting: "Skip to writing",
  close: "Close",
  noArticle: "There is no reading text for this question yet. Use the time to plan your ideas in your notes.",
  loadingArticle: "Loading the article…",
  prepOver: "Preparation time is over",
  startWriting: "Start writing",
  generate: "Create a brand-new question with AI",
  generateHint: "Writes a fresh practice question just for you (needs an account).",
  title: "Speaking & Writing Spin",
  subtitle: "Spin a random exam-style question, then answer it against the clock — just like on test day.",
  tabs: { part1: "Part 1", part2: "Part 2", part3: "Part 3", writing: "Writing" },
  empty: "No questions here yet. The site owner can add them in Admin → Questions.",
  press: "Press Spin to get your question.",
  spin: "Spin",
  spinAgain: "Spin again",
  mute: "Mute sounds",
  unmute: "Turn sounds on",
  youShouldSay: "You should say:",
  answerTime: "Answer time",
  planTime: "Planning time",
  writeTime: "Writing time",
  seconds: "sec",
  minutes: "min",
  start: { part1: "Start answering", part2: "Start planning", part3: "Start answering", writing: "Start preparing" },
  phase: { plan: "Planning", speak: "Speak now", answer: "Answer now", write: "Writing", done: "Time's up!" },
  stop: "Stop",
  practise: "Practise this with AI feedback",
  visualNote: "This task has a chart or diagram — open it in practice to see it.",
  doneNote: "Well done. Record it in practice to get a band estimate and corrections.",
};

const uz: SpinText = {
  section: "Yangi AI savol",
  prepTime: "Tayyorlanish vaqti",
  preparing: "Tayyorlanish",
  reading: "Reading",
  notes: "Your notes",
  notesPlaceholder: "G‘oyalar, so‘zlar, reja yozib oling…",
  skipToWriting: "Yozishga o‘tish",
  close: "Yopish",
  noArticle: "Bu savol uchun hali maqola yo‘q. Vaqtdan foydalanib, g‘oyalaringizni yozib oling.",
  loadingArticle: "Maqola yuklanmoqda…",
  prepOver: "Tayyorlanish vaqti tugadi",
  startWriting: "Yozishni boshlash",
  generate: "AI bilan butunlay yangi savol yaratish",
  generateHint: "Siz uchun yangi mashq savolini yozib beradi (akkaunt kerak).",
  title: "Speaking va Writing Spin",
  subtitle: "Tasodifiy imtihon savolini aylantiring va vaqt bilan javob bering — xuddi imtihon kunidagidek.",
  tabs: { part1: "Part 1", part2: "Part 2", part3: "Part 3", writing: "Writing" },
  empty: "Bu yerda hali savollar yo‘q. Sayt egasi ularni Admin → Questions bo‘limida qo‘shishi mumkin.",
  press: "Savol olish uchun Spin tugmasini bosing.",
  spin: "Spin",
  spinAgain: "Yana aylantirish",
  mute: "Ovozni o‘chirish",
  unmute: "Ovozni yoqish",
  youShouldSay: "You should say:",
  answerTime: "Javob vaqti",
  planTime: "Tayyorlanish vaqti",
  writeTime: "Yozish vaqti",
  seconds: "soniya",
  minutes: "daqiqa",
  start: { part1: "Javob berishni boshlash", part2: "Tayyorlanishni boshlash", part3: "Javob berishni boshlash", writing: "Tayyorlanishni boshlash" },
  phase: { plan: "Tayyorlanish", speak: "Endi gapiring", answer: "Javob bering", write: "Yozish", done: "Vaqt tugadi!" },
  stop: "To‘xtatish",
  practise: "Buni AI tekshiruvi bilan mashq qilish",
  visualNote: "Bu topshiriqda grafik yoki diagramma bor — uni ko‘rish uchun mashqda oching.",
  doneNote: "Barakalla. Band bahosi va tuzatishlar olish uchun mashqda yozib oling.",
};

export const SPIN_TEXT: Record<Locale, SpinText> = { en, uz };
