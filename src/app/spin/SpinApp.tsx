"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Dices, ImageIcon, RotateCcw, Sparkles, Square, Volume2, VolumeX } from "lucide-react";
import { SPIN_TEXT, type SpinItem, type SpinTab } from "@/lib/spin-content";
import { TASK2_CATEGORIES } from "@/lib/ielts";
import type { Locale } from "@/lib/i18n/dict";

const TABS: SpinTab[] = ["part1", "part2", "part3", "writing"];
const ANSWER_SECONDS: Record<"part1" | "part3", number[]> = { part1: [30, 45, 60], part3: [45, 60, 90] };
const PART2_SPEAK_SECONDS = 120;
const MUTE_KEY = "ei_spin_muted";

type Phase = "plan" | "speak" | "answer" | "write";
interface Timer {
  phase: Phase;
  endsAt: number;
  total: number;
}

// ───────────────────────────── Sounds (generated, no files) ─────────────────────────────

let audioCtx: AudioContext | null = null;
function beep(freq: number, ms: number, volume = 0.08, type: OscillatorType = "sine") {
  try {
    audioCtx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const ctx = audioCtx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + ms / 1000 + 0.02);
  } catch {
    /* sound is optional */
  }
}
const sounds = {
  tick: () => beep(1400, 25, 0.04, "square"),
  land: () => {
    beep(784, 140, 0.09);
    window.setTimeout(() => beep(1175, 220, 0.09), 120);
  },
  phase: () => beep(988, 250, 0.1),
  done: () => {
    beep(659, 180, 0.12);
    window.setTimeout(() => beep(659, 180, 0.12), 260);
    window.setTimeout(() => beep(523, 380, 0.12), 520);
  },
};

function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

export function SpinApp({
  locale,
  items,
  loggedIn,
  initialTab = "part1",
  writingTask = null,
  aiConfigured = false,
}: {
  locale: Locale;
  items: Record<SpinTab, SpinItem[]>;
  loggedIn: boolean;
  initialTab?: SpinTab;
  writingTask?: "TASK1" | "TASK2" | null;
  aiConfigured?: boolean;
}) {
  const c = SPIN_TEXT[locale];
  const router = useRouter();
  const [tab, setTab] = useState<SpinTab>(initialTab);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [shown, setShown] = useState<SpinItem | null>(null);
  const [rollKey, setRollKey] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [landed, setLanded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [answerSec, setAnswerSec] = useState<number>(initialTab === "part3" ? 60 : 45);
  const [planMin, setPlanMin] = useState(1);
  // Writing: minutes of preparation (reading + notes) before the student starts writing.
  const [writeMin, setWriteMin] = useState(15);
  const [article, setArticle] = useState<string | null | "loading">(null);
  const [notes, setNotes] = useState("");
  const [timer, setTimer] = useState<Timer | null>(null);
  const [left, setLeft] = useState(0);
  const [finished, setFinished] = useState(false);
  const [opening, setOpening] = useState(false);
  const bags = useRef<Partial<Record<SpinTab, SpinItem[]>>>({});
  const spinTimeouts = useRef<number[]>([]);
  const mutedRef = useRef(false);

  const play = useCallback((s: keyof typeof sounds) => {
    if (!mutedRef.current) sounds[s]();
  }, []);

  useEffect(() => {
    try {
      const m = localStorage.getItem(MUTE_KEY) === "1";
      setMuted(m);
      mutedRef.current = m;
    } catch {
      /* ignore */
    }
  }, []);

  const pool = items[tab];

  const clearSpin = () => {
    spinTimeouts.current.forEach((id) => window.clearTimeout(id));
    spinTimeouts.current = [];
  };

  const reset = useCallback(() => {
    clearSpin();
    setShown(null);
    setSpinning(false);
    setLanded(false);
    setTimer(null);
    setFinished(false);
  }, []);

  function switchTab(t: SpinTab) {
    if (t === tab) return;
    reset();
    setTab(t);
    if (t === "part1") setAnswerSec(45);
    if (t === "part3") setAnswerSec(60);
  }

  /** Next item from a shuffled bag, so the same question doesn't come back until all have been seen. */
  function drawNext(): SpinItem {
    let bag = bags.current[tab];
    if (!bag?.length) {
      bag = shuffle(pool);
      if (shown && bag.length > 1 && bag[bag.length - 1].key === shown.key) bag.unshift(bag.pop()!);
    }
    const next = bag.pop()!;
    bags.current[tab] = bag;
    return next;
  }

  function spin() {
    if (!pool.length || spinning) return;
    clearSpin();
    setTimer(null);
    setFinished(false);
    setLanded(false);
    const target = drawNext();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || pool.length === 1) {
      setShown(target);
      setRollKey((k) => k + 1);
      setLanded(true);
      play("land");
      return;
    }
    setSpinning(true);
    // Slot-machine roll: fast at first, slowing down, then landing on the target.
    const steps = 22;
    let t = 0;
    for (let i = 0; i < steps; i++) {
      t += 45 + Math.pow(i / steps, 3) * 330;
      const last = i === steps - 1;
      const id = window.setTimeout(() => {
        setShown(last ? target : pool[Math.floor(Math.random() * pool.length)]);
        setRollKey((k) => k + 1);
        if (last) {
          setSpinning(false);
          setLanded(true);
          play("land");
        } else play("tick");
      }, t);
      spinTimeouts.current.push(id);
    }
  }

  function startTimer() {
    if (!shown) return;
    setFinished(false);
    const phase: Phase = tab === "part2" ? "plan" : tab === "writing" ? "write" : "answer";
    const total = tab === "part2" ? planMin * 60 : tab === "writing" ? writeMin * 60 : answerSec;
    setTimer({ phase, endsAt: Date.now() + total * 1000, total });
    setLeft(total);
    play("phase");
  }

  function stopTimer() {
    setTimer(null);
    setFinished(false);
  }

  // Countdown; Part 2 moves from planning straight into the 2-minute talk.
  useEffect(() => {
    if (!timer) return;
    const id = window.setInterval(() => {
      const s = Math.ceil((timer.endsAt - Date.now()) / 1000);
      if (s > 0) {
        setLeft(s);
        return;
      }
      if (timer.phase === "plan") {
        setTimer({ phase: "speak", endsAt: Date.now() + PART2_SPEAK_SECONDS * 1000, total: PART2_SPEAK_SECONDS });
        setLeft(PART2_SPEAK_SECONDS);
        play("phase");
      } else {
        setTimer(null);
        setLeft(0);
        setFinished(true);
        play("done");
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [timer, play]);

  useEffect(() => () => clearSpin(), []);

  // Writing: load the reading article for the landed question (stored one, or written once by the AI).
  const landedQuestionId = landed && tab === "writing" ? shown?.questionId : undefined;
  useEffect(() => {
    if (!landedQuestionId || !shown) return;
    try {
      setNotes(localStorage.getItem(`ei_notes_${landedQuestionId}`) ?? "");
    } catch {
      setNotes("");
    }
    if (shown.article) {
      setArticle(shown.article);
      return;
    }
    let cancelled = false;
    setArticle("loading");
    fetch(`/api/writing/article?questionId=${encodeURIComponent(landedQuestionId)}`)
      .then((r) => (r.ok ? r.json() : { article: null }))
      .then((b: { article: string | null }) => !cancelled && setArticle(b.article ?? null))
      .catch(() => !cancelled && setArticle(null));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landedQuestionId]);

  function saveNotes(text: string) {
    setNotes(text);
    try {
      if (landedQuestionId) localStorage.setItem(`ei_notes_${landedQuestionId}`, text);
    } catch {
      /* ignore */
    }
  }

  function toggleMute() {
    const m = !muted;
    setMuted(m);
    mutedRef.current = m;
    try {
      localStorage.setItem(MUTE_KEY, m ? "1" : "0");
    } catch {
      /* ignore */
    }
  }

  /** Writing only: ask the AI for a brand-new question (the original "New AI question" feature). */
  async function generateNew() {
    if (!loggedIn) {
      router.push(`/login?next=${encodeURIComponent("/spin?tab=writing")}`);
      return;
    }
    setGenerating(true);
    setGenError(null);
    try {
      const task = writingTask ?? (Math.random() < 0.5 ? "TASK1" : "TASK2");
      const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
      const category = task === "TASK1" ? pick(["LINE_GRAPH", "BAR_CHART", "PIE_CHART", "TABLE"]) : pick(TASK2_CATEGORIES);
      const res = await fetch("/api/writing/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task, category }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Could not create a question. Please try again.");
      router.push(`/writing/practice/${body.questionId}`);
    } catch (e) {
      setGenError((e as Error).message);
      setGenerating(false);
    }
  }

  async function practise() {
    if (!shown) return;
    if (!loggedIn) {
      router.push(`/login?next=${encodeURIComponent("/spin")}`);
      return;
    }
    if (shown.questionId) {
      router.push(`/writing/practice/${shown.questionId}`);
      return;
    }
    if (!shown.topicId) return;
    setOpening(true);
    try {
      const res = await fetch("/api/speaking/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topicId: shown.topicId }) });
      if (res.status === 401) return router.push(`/login?next=${encodeURIComponent("/spin")}`);
      const body = await res.json();
      if (res.ok && body.sessionId) router.push(`/speaking/practice/${body.sessionId}`);
    } finally {
      setOpening(false);
    }
  }

  const progress = timer ? Math.min(1, Math.max(0, 1 - left / timer.total)) : 0;
  const phaseLabel = timer ? c.phase[timer.phase] : null;
  const bigText = shown && tab !== "part2" && tab !== "writing";
  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t, items[t].length])) as Record<SpinTab, number>, [items]);

  // Writing preparation screen: reading article, timer and notes, then on to the essay.
  if (tab === "writing" && shown && (timer || finished)) {
    const R = 44;
    const C = 2 * Math.PI * R;
    const paragraphs = typeof article === "string" && article !== "loading" ? article.split(/\n\s*\n/).filter(Boolean) : [];
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-bg">
        <div className="mx-auto flex min-h-full max-w-6xl flex-col px-4 py-8 sm:px-6 sm:py-10">
          <h2 className="mx-auto max-w-4xl text-center font-display text-2xl font-semibold leading-snug sm:text-3xl">{shown.text}</h2>
          <p className="mt-4 text-center text-sm font-semibold uppercase tracking-wider text-muted">{finished ? c.prepOver : c.preparing}</p>

          <div className="mt-6 grid flex-1 gap-5 lg:grid-cols-[1fr_auto_1fr] lg:items-stretch">
            <section className="flex min-h-72 flex-col rounded-2xl border border-border bg-surface p-5 lg:max-h-[60vh]">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">{c.reading}</h3>
              <div className="mt-3 flex-1 space-y-4 overflow-y-auto pr-2 text-[15px] leading-relaxed">
                {article === "loading" ? (
                  <p className="text-muted">{c.loadingArticle}</p>
                ) : paragraphs.length ? (
                  paragraphs.map((p, i) => <p key={i}>{p}</p>)
                ) : (
                  <p className="text-muted">{c.noArticle}</p>
                )}
              </div>
            </section>

            <div className="flex items-center justify-center lg:px-2">
              <div className="relative h-28 w-28">
                <svg viewBox="0 0 100 100" className="h-28 w-28 -rotate-90">
                  <circle cx="50" cy="50" r={R} fill="none" stroke="var(--surface-2)" strokeWidth="6" />
                  <circle
                    cx="50"
                    cy="50"
                    r={R}
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={C}
                    strokeDashoffset={C * (finished ? 0 : progress)}
                    style={{ transition: "stroke-dashoffset 0.3s linear" }}
                  />
                </svg>
                <p className="absolute inset-0 grid place-items-center font-display text-3xl font-semibold tabular-nums text-primary">{fmt(finished ? 0 : left)}</p>
              </div>
            </div>

            <section className="flex min-h-72 flex-col rounded-2xl border border-border bg-surface p-5 lg:max-h-[60vh]">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">{c.notes}</h3>
              <textarea
                value={notes}
                onChange={(e) => saveNotes(e.target.value)}
                placeholder={c.notesPlaceholder}
                aria-label={c.notes}
                className="mt-3 w-full flex-1 resize-none bg-transparent text-[15px] leading-relaxed outline-none placeholder:text-muted"
              />
            </section>
          </div>

          <div className="mt-6 flex flex-col items-center gap-3">
            <button onClick={practise} disabled={opening} className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-8 font-semibold text-primary-fg shadow-md hover:bg-primary-hover disabled:opacity-60">
              {finished ? c.startWriting : c.skipToWriting} <ArrowRight className="h-4 w-4" />
            </button>
            <button onClick={stopTimer} className="text-sm text-muted underline hover:text-text">
              {c.close}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-8">
      <div className="flex items-center gap-2">
        <div role="tablist" aria-label="Spin type" className="grid flex-1 grid-cols-4 gap-1 rounded-2xl border border-border bg-surface p-1">
          {TABS.map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => switchTab(t)}
              disabled={spinning}
              className={`rounded-xl px-2 py-2 text-sm font-medium transition ${tab === t ? "bg-primary text-primary-fg shadow-sm" : "text-muted hover:bg-surface-2 hover:text-text"}`}
            >
              {c.tabs[t]}
            </button>
          ))}
        </div>
        <button onClick={toggleMute} aria-label={muted ? c.unmute : c.mute} title={muted ? c.unmute : c.mute} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-surface text-muted hover:text-text">
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      {/* The reel */}
      <div
        className={`relative mt-6 flex min-h-56 items-center justify-center overflow-hidden rounded-3xl border bg-surface px-6 py-10 text-center transition-colors sm:px-10 ${landed ? "border-primary/40 shadow-lg shadow-primary/5" : "border-border"}`}
        aria-live="polite"
      >
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-surface to-transparent" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-surface to-transparent" />
        {!counts[tab] ? (
          <p className="text-muted">{c.empty}</p>
        ) : !shown ? (
          <p className="font-display text-2xl font-semibold text-muted sm:text-3xl">{c.press}</p>
        ) : (
          <div key={rollKey} className={spinning ? "reel-roll" : "reel-land"}>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">{shown.label}</p>
            <p className={`mt-3 font-display font-semibold leading-snug ${bigText ? "text-2xl sm:text-4xl" : "text-xl sm:text-2xl"} ${spinning ? "blur-[1px]" : ""}`}>{shown.text}</p>
            {shown.bullets?.length ? (
              <div className="mx-auto mt-4 max-w-md text-left">
                <p className="text-sm font-medium text-muted">{c.youShouldSay}</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm sm:text-base">
                  {shown.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {landed && shown.hasVisual && (
              <p className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs text-accent">
                <ImageIcon className="h-3.5 w-3.5" /> {c.visualNote}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="mt-6 flex flex-col items-center gap-5">
        {!timer && (
          <button
            onClick={spin}
            disabled={spinning || !counts[tab]}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-accent px-8 font-semibold text-white shadow-md transition hover:brightness-110 active:scale-95 disabled:opacity-50"
          >
            {shown && !spinning ? <RotateCcw className="h-4 w-4" /> : <Dices className="h-5 w-5" />} {shown && !spinning ? c.spinAgain : c.spin}
          </button>
        )}

        {landed && !timer && (
          <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-border bg-surface p-5">
            {(tab === "part1" || tab === "part3") && (
              <>
                <p className="text-sm text-muted">{c.answerTime}</p>
                <div className="flex gap-2">
                  {ANSWER_SECONDS[tab].map((s) => (
                    <button key={s} onClick={() => setAnswerSec(s)} className={`rounded-full px-4 py-1.5 text-sm font-medium ${answerSec === s ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted hover:text-text"}`}>
                      {s} {c.seconds}
                    </button>
                  ))}
                </div>
              </>
            )}
            {tab === "part2" && (
              <>
                <p className="text-sm text-muted">{c.planTime}</p>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((m) => (
                    <button key={m} onClick={() => setPlanMin(m)} className={`h-10 w-10 rounded-full text-sm font-semibold ${planMin === m ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted hover:text-text"}`}>
                      {m}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted">+ 2 {c.minutes} {c.phase.speak.toLowerCase()}</p>
              </>
            )}
            {tab === "writing" && (
              <>
                <p className="text-sm text-muted">
                  {c.prepTime}: <span className="font-semibold text-text">{writeMin} {c.minutes}</span>
                </p>
                <input type="range" min={5} max={30} step={5} value={writeMin} onChange={(e) => setWriteMin(Number(e.target.value))} aria-label={c.prepTime} className="w-full accent-[var(--primary)]" />
              </>
            )}
            <button onClick={startTimer} className="mt-1 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 font-medium text-primary-fg hover:bg-primary-hover">
              {c.start[tab]} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {timer && (
          <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-primary/30 bg-surface p-6">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">{phaseLabel}</p>
            <p className="font-display text-6xl font-semibold tabular-nums">{fmt(left)}</p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
            </div>
            <button onClick={stopTimer} className="mt-1 inline-flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm text-muted hover:text-text">
              <Square className="h-3.5 w-3.5" /> {c.stop}
            </button>
          </div>
        )}

        {finished && (
          <div className="flex w-full max-w-md flex-col items-center gap-2 rounded-2xl border border-success/40 bg-success-soft p-5 text-center">
            <p className="font-display text-2xl font-semibold">{c.phase.done}</p>
            <p className="text-sm text-muted">{c.doneNote}</p>
          </div>
        )}

        {landed && shown && (shown.topicId || shown.questionId) && (
          <button onClick={practise} disabled={opening} className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline disabled:opacity-60">
            {c.practise} <ArrowRight className="h-4 w-4" />
          </button>
        )}

        {tab === "writing" && aiConfigured && !timer && (
          <div className="mt-2 flex w-full max-w-md flex-col items-center gap-1 border-t border-border pt-5 text-center">
            <button onClick={generateNew} disabled={generating || spinning} className="inline-flex items-center gap-2 rounded-full border border-accent/40 px-5 py-2 text-sm font-medium text-accent hover:bg-accent-soft disabled:opacity-60">
              <Sparkles className="h-4 w-4" /> {generating ? "…" : c.generate}
            </button>
            <p className="text-xs text-muted">{c.generateHint}</p>
            {genError && <p className="text-xs text-danger">{genError}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
