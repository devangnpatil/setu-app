import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError, readJson, validationError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { checkRateLimit } from "@/lib/rate-limit";
import { articleSchema } from "@/lib/validation";
import type {
  ArticleDocument,
  ArticleView,
  UserDocument,
} from "@/lib/types";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);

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
  const articles = await db
    .collection<ArticleDocument>("articles")
    .find(cursorId ? { _id: { $lt: cursorId } } : {})
    .sort({ createdAt: -1, _id: -1 })
    .limit(10)
    .toArray();
  const liked = await db
    .collection("articleLikes")
    .find({
      userId: new ObjectId(session.user.id),
      articleId: { $in: articles.map((article) => article._id) },
    })
    .toArray();
  const likedIds = new Set(liked.map((like) => like.articleId.toString()));

  const authors = await db
    .collection<UserDocument>("users")
    .find({
      _id: {
        $in: articles.map((article) => article.authorId),
      },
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

  const items: ArticleView[] = articles.map((article) => ({
    id: article._id.toString(),
    title: article.title,
    body: article.body,
    createdAt: article.createdAt.toISOString(),
    viewCount: article.viewCount ?? 0,
    likeCount: article.likeCount ?? 0,
    commentCount: article.commentCount ?? 0,
    likedByViewer: likedIds.has(article._id.toString()),
    author: authorMap.get(article.authorId.toString()) ?? {
      id: article.authorId.toString(),
      username: "unknown",
      displayName: "Unknown user",
    },
  }));

  return Response.json({
    items,
    nextCursor:
      articles.length === 10
        ? articles[articles.length - 1]._id.toString()
        : null,
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);

  if (
    !(await checkRateLimit(
      "create-article",
      session.user.id,
      10,
      60_000,
    ))
  ) {
    return apiError("You are publishing too quickly. Please slow down.", 429);
  }

  const body = await readJson(request);
  const parsed = articleSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const db = await getDb();
  const now = new Date();
  const article = {
    authorId: new ObjectId(session.user.id),
    title: parsed.data.title,
    body: parsed.data.body,
    viewCount: 0,
    likeCount: 0,
    commentCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  const result = await db
    .collection<Omit<ArticleDocument, "_id">>("articles")
    .insertOne(article);

  return Response.json(
    {
      item: {
        id: result.insertedId.toString(),
        title: article.title,
        body: article.body,
        createdAt: article.createdAt.toISOString(),
        viewCount: 0,
        likeCount: 0,
        commentCount: 0,
        likedByViewer: false,
        author: {
          id: session.user.id,
          username: session.user.username,
          displayName: session.user.name ?? session.user.username,
        },
      } satisfies ArticleView,
    },
    { status: 201 },
  );
}
