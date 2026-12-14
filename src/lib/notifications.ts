import type { Db, ObjectId } from "mongodb";
import type {
  NotificationDocument,
  NotificationType,
} from "@/lib/types";

export async function createNotification(
  db: Db,
  recipientId: ObjectId,
  actorId: ObjectId,
  type: NotificationType,
  postId?: ObjectId,
) {
  if (recipientId.equals(actorId)) return;

  await db
    .collection<Omit<NotificationDocument, "_id">>("notifications")
    .insertOne({
      recipientId,
      actorId,
      type,
      ...(postId ? { postId } : {}),
      createdAt: new Date(),
    });
}
