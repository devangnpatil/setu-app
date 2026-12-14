import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError, readJson, validationError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { checkRateLimit } from "@/lib/rate-limit";
import { articleSchema } from "@/lib/validation";
import type { ArticleDocument } from "@/lib/types";

type Params = { params: Promise<{ articleId: string }> };

function parseArticleId(value: string) {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { articleId } = await params;
  const parsedArticleId = parseArticleId(articleId);
  if (!parsedArticleId) return apiError(i18n.errors.invalidArticle, 400);

  if (
    !(await checkRateLimit(
      "update-article",
      session.user.id,
      10,
      60_000,
    ))
  ) {
    return apiError("Too many article updates. Please try again later.", 429);
  }

  const body = await readJson(request);
  const parsed = articleSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const db = await getDb();
  const articles = db.collection<ArticleDocument>("articles");
  const article = await articles.findOne({ _id: parsedArticleId });
  if (!article) return apiError(i18n.errors.articleNotFound, 404);

  const viewerId = new ObjectId(session.user.id);
  if (!article.authorId.equals(viewerId)) {
    return apiError(i18n.errors.onlyOwnArticle, 403);
  }

  const updatedAt = new Date();
  const result = await articles.findOneAndUpdate(
    { _id: parsedArticleId, authorId: viewerId },
    {
      $set: {
        title: parsed.data.title,
        body: parsed.data.body,
        updatedAt,
      },
    },
    { returnDocument: "after" },
  );
  if (!result) return apiError(i18n.errors.articleNotFound, 404);

  return Response.json({
    article: {
      id: result._id.toString(),
      title: result.title,
      body: result.body,
      updatedAt: result.updatedAt.toISOString(),
    },
  });
}
