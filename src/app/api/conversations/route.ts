import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError, readJson, validationError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { checkRateLimit } from "@/lib/rate-limit";
import { conversationSchema } from "@/lib/validation";
import type {
  ConversationDocument,
  ConversationView,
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
  const viewerId = new ObjectId(session.user.id);
  const conversations = await db
    .collection<ConversationDocument>("conversations")
    .find({
      participantIds: viewerId,
      ...(cursorId ? { _id: { $lt: cursorId } } : {}),
    })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(20)
    .toArray();

  const participantIds = conversations.flatMap((conversation) =>
    conversation.participantIds.filter((id) => !id.equals(viewerId)),
  );
  const users = await db
    .collection<UserDocument>("users")
    .find({ _id: { $in: participantIds } })
    .toArray();
  const userMap = new Map(users.map((user) => [user._id.toString(), user]));

  const items: ConversationView[] = conversations.flatMap((conversation) => {
    const participantId = conversation.participantIds.find(
      (id) => !id.equals(viewerId),
    );
    const participant = participantId
      ? userMap.get(participantId.toString())
      : undefined;
    if (!participant) return [];
    return [
      {
        id: conversation._id.toString(),
        participant: {
          id: participant._id.toString(),
          username: participant.username,
          displayName: participant.displayName,
        },
        updatedAt: conversation.updatedAt.toISOString(),
        lastMessageText: conversation.lastMessageText,
        lastMessageAt: conversation.lastMessageAt?.toISOString(),
      },
    ];
  });

  return Response.json({
    items,
    nextCursor:
      conversations.length === 20
        ? conversations[conversations.length - 1]._id.toString()
        : null,
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);

  if (
    !(await checkRateLimit(
      "create-conversation",
      session.user.id,
      20,
      60_000,
    ))
  ) {
    return apiError("Too many conversation requests. Please slow down.", 429);
  }

  const body = await readJson(request);
  const parsed = conversationSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const db = await getDb();
  const viewerId = new ObjectId(session.user.id);
  const target = await db.collection<UserDocument>("users").findOne({
    username: parsed.data.username,
  });
  if (!target) return apiError(i18n.errors.userNotFound, 404);
  if (target._id.equals(viewerId)) {
    return apiError(i18n.errors.cannotConversationSelf, 400);
  }

  const participantIds = [viewerId, target._id].sort((a, b) =>
    a.toString().localeCompare(b.toString()),
  );
  const participantKey = participantIds.map((id) => id.toString()).join(":");
  const conversation = await db
    .collection<ConversationDocument>("conversations")
    .findOneAndUpdate(
      { participantKey },
      {
        $set: { updatedAt: new Date() },
        $setOnInsert: {
          participantKey,
          participantIds,
          lastMessageText: "",
        },
      },
      { upsert: true, returnDocument: "after" },
    );

  if (!conversation) {
    return apiError(i18n.errors.couldNotCreateConversation, 500);
  }

  return Response.json(
    {
      conversation: {
        id: conversation._id.toString(),
        participant: {
          id: target._id.toString(),
          username: target.username,
          displayName: target.displayName,
        },
        updatedAt: conversation.updatedAt.toISOString(),
        lastMessageText: conversation.lastMessageText,
        lastMessageAt: conversation.lastMessageAt?.toISOString(),
      } satisfies ConversationView,
    },
    { status: 201 },
  );
}
