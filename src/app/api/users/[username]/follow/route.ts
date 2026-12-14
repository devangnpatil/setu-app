import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { createNotification } from "@/lib/notifications";
import { checkRateLimit } from "@/lib/rate-limit";

type Params = { params: Promise<{ username: string }> };

export async function POST(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { username } = await params;

  if (
    !(await checkRateLimit("follow", session.user.id, 30, 60_000))
  ) {
    return apiError("Too many follow requests. Please slow down.", 429);
  }

  const db = await getDb();
  const target = await db.collection("users").findOne({
    username: username.toLowerCase(),
  });
  if (!target) return apiError(i18n.errors.userNotFound, 404);

  const followerId = new ObjectId(session.user.id);
  if (target._id.equals(followerId)) {
    return apiError(i18n.errors.cannotFollowSelf, 400);
  }

  try {
    await db.collection("follows").insertOne({
      followerId,
      followingId: target._id,
      createdAt: new Date(),
    });
    await createNotification(db, target._id, followerId, "follow");
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return Response.json({ ok: true, following: true });
    }
    throw error;
  }

  return Response.json({ ok: true, following: true });
}

export async function DELETE(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { username } = await params;

  if (
    !(await checkRateLimit("unfollow", session.user.id, 30, 60_000))
  ) {
    return apiError("Too many follow requests. Please slow down.", 429);
  }

  const db = await getDb();
  const target = await db.collection("users").findOne({
    username: username.toLowerCase(),
  });
  if (!target) return apiError(i18n.errors.userNotFound, 404);

  await db.collection("follows").deleteOne({
    followerId: new ObjectId(session.user.id),
    followingId: target._id,
  });

  return Response.json({ ok: true, following: false });
}
