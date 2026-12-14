import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError, readJson, validationError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { checkRateLimit } from "@/lib/rate-limit";
import { commentSchema } from "@/lib/validation";
import type {
  ArticleCommentDocument,
  CommentView,
  UserDocument,
} from "@/lib/types";

type Params = { params: Promise<{ articleId: string }> };

function parseArticleId(value: string) {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
}

export async function GET(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { articleId } = await params;
  const parsedArticleId = parseArticleId(articleId);
  if (!parsedArticleId) return apiError(i18n.errors.invalidArticle, 400);

  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor");
  let cursorId: ObjectId | undefined;
  if (cursor) {
    try {
      cursorId = new ObjectId(cursor);
    } catch {
      return apiError(i18n.errors.invalidCursor, 400);
    }
  }

  const db = await getDb();
  const comments = await db
    .collection<ArticleCommentDocument>("articleComments")
    .find({
      articleId: parsedArticleId,
      ...(cursorId ? { _id: { $lt: cursorId } } : {}),
    })
    .sort({ createdAt: -1, _id: -1 })
    .limit(20)
    .toArray();

  const authors = await db
    .collection<UserDocument>("users")
    .find({
      _id: { $in: comments.map((comment) => comment.authorId) },
    })
    .toArray();
  const authorMap = new Map(
    authors.map((author) => [
      author._id.toString(),
      {
        id: author._id.toString(),
        username: author.username,
        displayName: author.displayName,
      },
    ]),
  );

  const items: CommentView[] = comments.map((comment) => ({
    id: comment._id.toString(),
    text: comment.text,
    createdAt: comment.createdAt.toISOString(),
    author: authorMap.get(comment.authorId.toString()) ?? {
      id: comment.authorId.toString(),
      username: "unknown",
      displayName: "Unknown user",
    },
  }));

  return Response.json({
    items,
    nextCursor:
      comments.length === 20
        ? comments[comments.length - 1]._id.toString()
        : null,
  });
}

export async function POST(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { articleId } = await params;
  const parsedArticleId = parseArticleId(articleId);
  if (!parsedArticleId) return apiError(i18n.errors.invalidArticle, 400);

  if (
    !(await checkRateLimit(
      "article-comment",
      session.user.id,
      30,
      60_000,
    ))
  ) {
    return apiError("You are commenting too quickly. Please slow down.", 429);
  }

  const body = await readJson(request);
  const parsed = commentSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const db = await getDb();
  const article = await db
    .collection("articles")
    .findOne({ _id: parsedArticleId });
  if (!article) return apiError(i18n.errors.articleNotFound, 404);

  const comment = {
    articleId: parsedArticleId,
    authorId: new ObjectId(session.user.id),
    text: parsed.data.text,
    createdAt: new Date(),
  };
  const result = await db
    .collection<Omit<ArticleCommentDocument, "_id">>("articleComments")
    .insertOne(comment);
  await db
    .collection("articles")
    .updateOne(
      { _id: parsedArticleId },
      { $inc: { commentCount: 1 } },
    );

  return Response.json(
    {
      item: {
        id: result.insertedId.toString(),
        text: comment.text,
        createdAt: comment.createdAt.toISOString(),
        author: {
          id: session.user.id,
          username: session.user.username,
          displayName: session.user.name ?? session.user.username,
        },
      } satisfies CommentView,
    },
    { status: 201 },
  );
}
