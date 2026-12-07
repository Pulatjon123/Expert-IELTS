"use client";
import { useEffect, useState } from "react";
import { StickyNote } from "lucide-react";

/** Notes the student wrote in Spin → Start preparing, shown above the essay editor (kept in this browser only). */
export function PrepNotes({ questionId }: { questionId: string }) {
  const [notes, setNotes] = useState("");
  useEffect(() => {
    try {
      setNotes(localStorage.getItem(`ei_notes_${questionId}`) ?? "");
    } catch {
      /* ignore */
    }
  }, [questionId]);
  if (!notes.trim()) return null;
  return (
    <details open className="mt-4 rounded-xl border border-border bg-surface-2/60 p-4">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
        <StickyNote className="h-4 w-4 text-accent" /> Your notes
      </summary>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted">{notes}</p>
    </details>
  );
}
