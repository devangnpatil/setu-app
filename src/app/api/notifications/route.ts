import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import type {
  NotificationDocument,
  NotificationView,
  UserDocument,
} from "@/lib/types";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);

  const db = await getDb();
  const recipientId = new ObjectId(session.user.id);
  const notifications = db.collection<NotificationDocument>("notifications");

  const url = new URL(request.url);
  if (url.searchParams.get("countOnly") === "true") {
    const unreadCount = await notifications.countDocuments({
      recipientId,
      readAt: { $exists: false },
    });
    return Response.json({ unreadCount });
  }

  const cursor = url.searchParams.get("cursor");
  let cursorId: ObjectId | undefined;
  if (cursor) {
    try {
      cursorId = new ObjectId(cursor);
    } catch {
      return apiError(i18n.errors.invalidCursor, 400);
    }
  }

  const items = await notifications
    .find({
      recipientId,
      ...(cursorId ? { _id: { $lt: cursorId } } : {}),
    })
    .sort({ createdAt: -1, _id: -1 })
    .limit(20)
    .toArray();

  const actors = await db
    .collection<UserDocument>("users")
    .find({
      _id: { $in: items.map((item) => item.actorId) },
    })
    .toArray();
  const actorMap = new Map(
    actors.map((actor) => [
      actor._id.toString(),
      {
        id: actor._id.toString(),
        username: actor.username,
        displayName: actor.displayName,
      },
    ]),
  );
  const unreadCount = await notifications.countDocuments({
    recipientId,
    readAt: { $exists: false },
  });

  const responseItems: NotificationView[] = items.map((item) => ({
    id: item._id.toString(),
    type: item.type,
    actor: actorMap.get(item.actorId.toString()) ?? {
      id: item.actorId.toString(),
      username: "unknown",
      displayName: "Unknown user",
    },
    ...(item.postId ? { postId: item.postId.toString() } : {}),
    createdAt: item.createdAt.toISOString(),
    read: Boolean(item.readAt),
  }));

  return Response.json({
    items: responseItems,
    nextCursor:
      items.length === 20 ? items[items.length - 1]._id.toString() : null,
    unreadCount,
  });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);

  const body = await request.json().catch(() => null);
  const id =
    typeof body?.id === "string" ? body.id : undefined;
  const db = await getDb();
  const recipientId = new ObjectId(session.user.id);
  const notifications = db.collection<NotificationDocument>("notifications");
  const readAt = new Date();

  if (id) {
    let notificationId: ObjectId;
    try {
      notificationId = new ObjectId(id);
    } catch {
      return apiError(i18n.errors.invalidNotification, 400);
    }
    await notifications.updateOne(
      { _id: notificationId, recipientId },
      { $set: { readAt } },
    );
  } else {
    await notifications.updateMany(
      { recipientId, readAt: { $exists: false } },
      { $set: { readAt } },
    );
  }

  return Response.json({ ok: true });
}
