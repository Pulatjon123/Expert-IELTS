import "server-only";
import { z } from "zod";
import type { WritingQuestion } from "@prisma/client";
import { generateStructured } from "./claude";

const SYSTEM = `You write short reading articles that help IELTS candidates prepare to write a Task 2 essay.
- 230–300 words of clear, neutral, magazine-style English at about B2–C1 level, in 4–5 paragraphs separated by a blank line.
- Explain the background of the topic and present the main arguments on the different sides, with realistic everyday examples.
- Use useful topic vocabulary and collocations naturally.
- Do NOT write an essay, do NOT answer the question or give an opinion, and do NOT mention IELTS.
- Do not invent precise statistics, studies, quotes or names of real people.`;

const ArticleSchema = z.object({ article: z.string() });

export async function generateReadingArticle(q: Pick<WritingQuestion, "prompt" | "topic">) {
  const { data } = await generateStructured({
    feature: "reading_article",
    userId: null,
    system: SYSTEM,
    prompt: `Topic: ${q.topic}\n\nEssay question the student will answer later:\n${q.prompt}\n\nWrite the reading article.`,
    schema: ArticleSchema,
    tier: "fast",
    effort: "low",
    maxTokens: 3000,
  });
  return data.article.trim();
}
