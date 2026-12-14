import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";

type Params = { params: Promise<{ articleId: string }> };

function parseArticleId(value: string) {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
}

export async function POST(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Please sign in.", 401);
  const { articleId } = await params;
  const parsedArticleId = parseArticleId(articleId);
  if (!parsedArticleId) return apiError("Invalid article.", 400);

  if (
    !(await checkRateLimit(
      "article-like",
      session.user.id,
      30,
      60_000,
    ))
  ) {
    return apiError("Too many requests. Please slow down.", 429);
  }

  const db = await getDb();
  const article = await db
    .collection("articles")
    .findOne({ _id: parsedArticleId });
  if (!article) return apiError("Article not found.", 404);

  const userId = new ObjectId(session.user.id);
  try {
    await db.collection("articleLikes").insertOne({
      articleId: parsedArticleId,
      userId,
      createdAt: new Date(),
    });
    await db
      .collection("articles")
      .updateOne(
        { _id: parsedArticleId },
        { $inc: { likeCount: 1 } },
      );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return Response.json({ ok: true, liked: true });
    }
    throw error;
  }

  return Response.json({ ok: true, liked: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Please sign in.", 401);
  const { articleId } = await params;
  const parsedArticleId = parseArticleId(articleId);
  if (!parsedArticleId) return apiError("Invalid article.", 400);

  if (
    !(await checkRateLimit(
      "article-unlike",
      session.user.id,
      30,
      60_000,
    ))
  ) {
    return apiError("Too many requests. Please slow down.", 429);
  }

  const db = await getDb();
  const result = await db.collection("articleLikes").deleteOne({
    articleId: parsedArticleId,
    userId: new ObjectId(session.user.id),
  });

  if (result.deletedCount === 1) {
    await db
      .collection("articles")
      .updateOne(
        { _id: parsedArticleId, likeCount: { $gt: 0 } },
        { $inc: { likeCount: -1 } },
      );
  }

  return Response.json({ ok: true, liked: false });
}
