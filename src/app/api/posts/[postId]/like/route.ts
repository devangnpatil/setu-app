import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { createNotification } from "@/lib/notifications";
import { checkRateLimit } from "@/lib/rate-limit";

type Params = { params: Promise<{ postId: string }> };

function parsePostId(value: string) {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
}

export async function POST(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { postId } = await params;
  const parsedPostId = parsePostId(postId);
  if (!parsedPostId) return apiError(i18n.errors.invalidPost, 400);

  if (
    !(await checkRateLimit("like", session.user.id, 30, 60_000))
  ) {
    return apiError("Too many requests. Please slow down.", 429);
  }

  const db = await getDb();
  const post = await db.collection("posts").findOne({ _id: parsedPostId });
  if (!post) return apiError(i18n.errors.postNotFound, 404);

  const userId = new ObjectId(session.user.id);
  try {
    await db.collection("likes").insertOne({
      postId: parsedPostId,
      userId,
      createdAt: new Date(),
    });
    await db
      .collection("posts")
      .updateOne({ _id: parsedPostId }, { $inc: { likeCount: 1 } });
    await createNotification(
      db,
      post.authorId,
      userId,
      "like",
      parsedPostId,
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

export async function DELETE(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { postId } = await params;
  const parsedPostId = parsePostId(postId);
  if (!parsedPostId) return apiError(i18n.errors.invalidPost, 400);

  if (
    !(await checkRateLimit("unlike", session.user.id, 30, 60_000))
  ) {
    return apiError("Too many requests. Please slow down.", 429);
  }

  const db = await getDb();
  const result = await db.collection("likes").deleteOne({
    postId: parsedPostId,
    userId: new ObjectId(session.user.id),
  });

  if (result.deletedCount === 1) {
    await db
      .collection("posts")
      .updateOne(
        { _id: parsedPostId, likeCount: { $gt: 0 } },
        { $inc: { likeCount: -1 } },
      );
  }

  return Response.json({ ok: true, liked: false });
}
