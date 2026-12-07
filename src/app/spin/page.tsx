import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { prisma } from "@/lib/db";
import { isClaudeConfigured } from "@/lib/ai/claude";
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
    prisma.writingQuestion.findMany({ where: { isActive: true }, select: { id: true, task: true, topic: true, prompt: true, visual: true, imageUrl: true, article: true } }),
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
      article: w.article,
    });
  }
  return items;
}

const TAB_IDS: SpinTab[] = ["part1", "part2", "part3", "writing"];

export default async function SpinPage({ searchParams }: { searchParams: Promise<{ tab?: string; task?: string }> }) {
  const [{ locale }, user, items, sp] = await Promise.all([getT(), getCurrentUser(), getItems(), searchParams]);
  const c = SPIN_TEXT[locale];
  const tab = TAB_IDS.includes(sp.tab as SpinTab) ? (sp.tab as SpinTab) : "part1";
  const task = sp.task === "TASK1" || sp.task === "TASK2" ? sp.task : null;
  // Opened from Writing Task 1 / Task 2: only spin that task's questions.
  if (task) items.writing = items.writing.filter((w) => w.task === task);
  const back = tab === "writing" ? { href: "/writing", label: "Writing" } : { href: "/speaking", label: "Speaking" };
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
      <Link href={back.href} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-text">
        <ArrowLeft className="h-4 w-4" /> {back.label}
      </Link>
      <div className="mt-4 text-center">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent">
          <Sparkles className="h-3.5 w-3.5" /> {c.section}
        </p>
        <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight sm:text-5xl">{c.title}</h1>
        <p className="mx-auto mt-3 max-w-xl text-muted">{c.subtitle}</p>
      </div>
      <SpinApp locale={locale} items={items} loggedIn={Boolean(user)} initialTab={tab} writingTask={task} aiConfigured={isClaudeConfigured()} />
    </div>
  );
}
