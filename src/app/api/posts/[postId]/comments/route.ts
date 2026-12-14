import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError, readJson, validationError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { checkRateLimit } from "@/lib/rate-limit";
import { createNotification } from "@/lib/notifications";
import { commentSchema } from "@/lib/validation";
import type { CommentDocument, CommentView, UserDocument } from "@/lib/types";

type Params = { params: Promise<{ postId: string }> };

function parsePostId(value: string) {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
}

export async function GET(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { postId } = await params;
  const parsedPostId = parsePostId(postId);
  if (!parsedPostId) return apiError(i18n.errors.invalidPost, 400);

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
  const query = {
    postId: parsedPostId,
    ...(cursorId ? { _id: { $lt: cursorId } } : {}),
  };
  const comments = await db
    .collection<CommentDocument>("comments")
    .find(query)
    .sort({ createdAt: -1, _id: -1 })
    .limit(20)
    .toArray();

  const authors = await db
    .collection<UserDocument>("users")
    .find({
      _id: {
        $in: comments.map((comment) => comment.authorId),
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
  const { postId } = await params;
  const parsedPostId = parsePostId(postId);
  if (!parsedPostId) return apiError(i18n.errors.invalidPost, 400);

  if (
    !(await checkRateLimit(
      "create-comment",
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
  const post = await db.collection("posts").findOne({ _id: parsedPostId });
  if (!post) return apiError(i18n.errors.postNotFound, 404);

  const comment = {
    postId: parsedPostId,
    authorId: new ObjectId(session.user.id),
    text: parsed.data.text,
    createdAt: new Date(),
  };
  const result = await db
    .collection<Omit<CommentDocument, "_id">>("comments")
    .insertOne(comment);
  await db
    .collection("posts")
    .updateOne({ _id: parsedPostId }, { $inc: { commentCount: 1 } });
  await createNotification(
    db,
    post.authorId,
    comment.authorId,
    "comment",
    parsedPostId,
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
