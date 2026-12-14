import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError, readJson, validationError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { checkRateLimit } from "@/lib/rate-limit";
import { messageSchema } from "@/lib/validation";
import type {
  ConversationDocument,
  MessageDocument,
  MessageView,
} from "@/lib/types";

type Params = { params: Promise<{ conversationId: string }> };

function parseObjectId(value: string) {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
}

async function getConversation(
  conversationId: ObjectId,
  viewerId: ObjectId,
) {
  const db = await getDb();
  const conversation = await db
    .collection<ConversationDocument>("conversations")
    .findOne({ _id: conversationId });
  if (!conversation) return null;
  if (!conversation.participantIds.some((id) => id.equals(viewerId))) {
    return null;
  }
  return { db, conversation };
}

export async function GET(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { conversationId } = await params;
  const parsedConversationId = parseObjectId(conversationId);
  if (!parsedConversationId) {
    return apiError(i18n.errors.invalidConversation, 400);
  }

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

  const viewerId = new ObjectId(session.user.id);
  const result = await getConversation(parsedConversationId, viewerId);
  if (!result) {
    return apiError(i18n.errors.conversationNotFound, 404);
  }

  const messages = await result.db
    .collection<MessageDocument>("messages")
    .find({
      conversationId: parsedConversationId,
      ...(cursorId ? { _id: { $lt: cursorId } } : {}),
    })
    .sort({ createdAt: -1, _id: -1 })
    .limit(20)
    .toArray();

  await result.db.collection<MessageDocument>("messages").updateMany(
    {
      conversationId: parsedConversationId,
      senderId: { $ne: viewerId },
      readBy: { $ne: viewerId },
    },
    { $addToSet: { readBy: viewerId } },
  );

  const items: MessageView[] = messages.map((message) => ({
    id: message._id.toString(),
    text: message.text,
    createdAt: message.createdAt.toISOString(),
    senderId: message.senderId.toString(),
  }));

  return Response.json({
    items,
    nextCursor:
      messages.length === 20
        ? messages[messages.length - 1]._id.toString()
        : null,
  });
}

export async function POST(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { conversationId } = await params;
  const parsedConversationId = parseObjectId(conversationId);
  if (!parsedConversationId) {
    return apiError(i18n.errors.invalidConversation, 400);
  }

  if (
    !(await checkRateLimit(
      "send-message",
      session.user.id,
      60,
      60_000,
    ))
  ) {
    return apiError("You are sending messages too quickly.", 429);
  }

  const body = await readJson(request);
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const viewerId = new ObjectId(session.user.id);
  const result = await getConversation(parsedConversationId, viewerId);
  if (!result) {
    return apiError(i18n.errors.conversationNotFound, 404);
  }

  const createdAt = new Date();
  const message = {
    conversationId: parsedConversationId,
    senderId: viewerId,
    text: parsed.data.text,
    createdAt,
    readBy: [viewerId],
  };
  const inserted = await result.db
    .collection<Omit<MessageDocument, "_id">>("messages")
    .insertOne(message);

  await result.db.collection("conversations").updateOne(
    { _id: parsedConversationId },
    {
      $set: {
        updatedAt: createdAt,
        lastMessageText: parsed.data.text,
        lastMessageAt: createdAt,
      },
    },
  );

  return Response.json(
    {
      item: {
        id: inserted.insertedId.toString(),
        text: message.text,
        createdAt: createdAt.toISOString(),
        senderId: viewerId.toString(),
      } satisfies MessageView,
    },
    { status: 201 },
  );
}
