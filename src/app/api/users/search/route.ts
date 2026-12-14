import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import type { PublicUser, UserDocument } from "@/lib/types";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);

  const url = new URL(request.url);
  const query = url.searchParams.get("q")?.trim() ?? "";
  const cursor = url.searchParams.get("cursor");

  if (query.length < 1 || query.length > 50) {
    return apiError(i18n.errors.invalidSearchTerms, 400);
  }

  let cursorId: ObjectId | undefined;
  if (cursor) {
    try {
      cursorId = new ObjectId(cursor);
    } catch {
      return apiError(i18n.errors.invalidCursor, 400);
    }
  }

  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(escaped, "i");
  const db = await getDb();
  const users = await db
    .collection<UserDocument>("users")
    .find({
      $and: [
        {
          $or: [
            { username: { $regex: regex } },
            { displayName: { $regex: regex } },
          ],
        },
        ...(cursorId ? [{ _id: { $gt: cursorId } }] : []),
      ],
    })
    .sort({ username: 1, _id: 1 })
    .limit(20)
    .toArray();

  const items: PublicUser[] = users.map((user) => ({
    id: user._id.toString(),
    username: user.username,
    displayName: user.displayName,
  }));

  return Response.json({
    items,
    nextCursor:
      users.length === 20 ? users[users.length - 1]._id.toString() : null,
  });
}

