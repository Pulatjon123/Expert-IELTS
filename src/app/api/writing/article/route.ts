import { prisma } from "@/lib/db";
import { HttpError } from "@/lib/auth";
import { handler, json } from "@/lib/api";
import { isClaudeConfigured } from "@/lib/ai/claude";
import { generateReadingArticle } from "@/lib/ai/article";

export const maxDuration = 120;

/**
 * Reading article for Spin preparation. Returns the stored one; if there is none and the AI is configured,
 * writes it once and stores it for every later student (so each question costs at most one AI call).
 */
export const GET = handler(async (req: Request) => {
  const questionId = new URL(req.url).searchParams.get("questionId") ?? "";
  if (!/^[a-z0-9]{10,40}$/.test(questionId)) throw new HttpError(400, "Invalid question.");
  const q = await prisma.writingQuestion.findFirst({ where: { id: questionId, isActive: true }, select: { id: true, topic: true, prompt: true, article: true } });
  if (!q) throw new HttpError(404, "Question not found.");
  if (q.article) return json({ article: q.article });
  if (!isClaudeConfigured()) return json({ article: null });
  const article = await generateReadingArticle(q);
  await prisma.writingQuestion.updateMany({ where: { id: q.id, article: null }, data: { article } });
  return json({ article });
});
