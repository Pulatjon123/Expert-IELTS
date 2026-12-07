import { prisma } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { SPIN_TEXT, type SpinItem, type SpinTab } from "@/lib/spin-content";
import { SpinApp } from "./SpinApp";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Speaking & Writing Spin",
  description: "Spin a random IELTS Speaking (Part 1, 2, 3) or Writing question and answer it with exam-style timing. Free.",
};

async function getItems(): Promise<Record<SpinTab, SpinItem[]>> {
  const [topics, writing] = await Promise.all([
    prisma.speakingTopic.findMany({ where: { isActive: true }, select: { id: true, part: true, topic: true, questions: true, cueCard: true, bulletPoints: true } }),
    prisma.writingQuestion.findMany({ where: { isActive: true }, select: { id: true, task: true, topic: true, prompt: true, visual: true, imageUrl: true } }),
  ]);
  const items: Record<SpinTab, SpinItem[]> = { part1: [], part2: [], part3: [], writing: [] };
  for (const t of topics) {
    if (t.part === 2) {
      if (t.cueCard) items.part2.push({ key: t.id, text: t.cueCard, bullets: t.bulletPoints ?? [], label: t.topic, topicId: t.id });
      continue;
    }
    const tab = t.part === 1 ? "part1" : "part3";
    (t.questions ?? []).forEach((q, i) => items[tab].push({ key: `${t.id}:${i}`, text: q, label: t.topic, topicId: t.id }));
  }
  for (const w of writing) {
    items.writing.push({
      key: w.id,
      // Show the question itself; drop the standard closing instruction lines to keep the reel readable.
      text: w.prompt.split(/\n\s*\n/)[0].trim(),
      label: `${w.task === "TASK1" ? "Task 1" : "Task 2"} · ${w.topic}`,
      questionId: w.id,
      task: w.task,
      hasVisual: Boolean(w.visual || w.imageUrl),
    });
  }
  return items;
}

export default async function SpinPage() {
  const [{ locale }, user, items] = await Promise.all([getT(), getCurrentUser(), getItems()]);
  const c = SPIN_TEXT[locale];
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      <div className="text-center">
        <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">{c.title}</h1>
        <p className="mx-auto mt-3 max-w-xl text-muted">{c.subtitle}</p>
      </div>
      <SpinApp locale={locale} items={items} loggedIn={Boolean(user)} />
    </div>
  );
}
