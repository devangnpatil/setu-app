import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import type { PublicUser, UserDocument } from "@/lib/types";

type FollowDocument = {
  _id: ObjectId;
  followerId: ObjectId;
  followingId: ObjectId;
  createdAt: Date;
};

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);

  const url = new URL(request.url);
  const mode = url.searchParams.get("mode");
  const cursor = url.searchParams.get("cursor");

  if (mode !== "following" && mode !== "followers") {
    return apiError("Choose following or followers.", 400);
  }

  let cursorId: ObjectId | undefined;
  if (cursor) {
    try {
      cursorId = new ObjectId(cursor);
    } catch {
      return apiError(i18n.errors.invalidCursor, 400);
    }
  }

  const db = await getDb();
  const viewerId = new ObjectId(session.user.id);
  const relationship =
    mode === "following"
      ? { followerId: viewerId }
      : { followingId: viewerId };
  const follows = await db
    .collection<FollowDocument>("follows")
    .find({
      ...relationship,
      ...(cursorId ? { _id: { $lt: cursorId } } : {}),
    })
    .sort({ createdAt: -1, _id: -1 })
    .limit(20)
    .toArray();

  const userIds =
    mode === "following"
      ? follows.map((follow) => follow.followingId)
      : follows.map((follow) => follow.followerId);
  const users = await db
    .collection<UserDocument>("users")
    .find({ _id: { $in: userIds } })
    .toArray();
  const userMap = new Map(users.map((user) => [user._id.toString(), user]));

  const followingRelations = await db
    .collection<FollowDocument>("follows")
    .find({
      followerId: viewerId,
      followingId: { $in: userIds },
    })
    .toArray();
  const followingIds = new Set(
    followingRelations.map((follow) => follow.followingId.toString()),
  );

  const items: PublicUser[] = userIds.flatMap((id) => {
    const user = userMap.get(id.toString());
    if (!user) return [];
    return [
      {
        id: user._id.toString(),
        username: user.username,
        displayName: user.displayName,
        isFollowing: followingIds.has(user._id.toString()),
      },
    ];
  });

  return Response.json({
    items,
    nextCursor:
      follows.length === 20 ? follows[follows.length - 1]._id.toString() : null,
  });
}
