import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError, readJson, validationError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { checkRateLimit } from "@/lib/rate-limit";
import { callSchema } from "@/lib/validation";
import type {
  CallDocument,
  CallView,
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
  const calls = await db
    .collection<CallDocument>("calls")
    .find({
      participantIds: viewerId,
      ...(cursorId ? { _id: { $lt: cursorId } } : {}),
    })
    .sort({ startedAt: -1, _id: -1 })
    .limit(20)
    .toArray();

  const participantIds = calls.map((call) =>
    call.callerId.equals(viewerId) ? call.recipientId : call.callerId,
  );
  const users = await db
    .collection<UserDocument>("users")
    .find({ _id: { $in: participantIds } })
    .toArray();
  const userMap = new Map(users.map((user) => [user._id.toString(), user]));

  const items: CallView[] = calls.flatMap((call) => {
    const participantId = call.callerId.equals(viewerId)
      ? call.recipientId
      : call.callerId;
    const participant = userMap.get(participantId.toString());
    if (!participant) return [];
    return [
      {
        id: call._id.toString(),
        callerId: call.callerId.toString(),
        recipientId: call.recipientId.toString(),
        participant: {
          id: participant._id.toString(),
          username: participant.username,
          displayName: participant.displayName,
        },
        type: call.type,
        status: call.status,
        startedAt: call.startedAt.toISOString(),
        ...(call.endedAt
          ? { endedAt: call.endedAt.toISOString() }
          : {}),
        ...(call.durationSeconds !== undefined
          ? { durationSeconds: call.durationSeconds }
          : {}),
      },
    ];
  });

  return Response.json({
    items,
    nextCursor:
      calls.length === 20 ? calls[calls.length - 1]._id.toString() : null,
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);

  if (
    !(await checkRateLimit(
      "start-call",
      session.user.id,
      20,
      60_000,
    ))
  ) {
    return apiError("Too many call requests. Please slow down.", 429);
  }

  const body = await readJson(request);
  const parsed = callSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const db = await getDb();
  const callerId = new ObjectId(session.user.id);
  const recipient = await db.collection<UserDocument>("users").findOne({
    username: parsed.data.username,
  });
  if (!recipient) return apiError(i18n.errors.userNotFound, 404);
  if (recipient._id.equals(callerId)) {
    return apiError(i18n.errors.cannotCallSelf, 400);
  }

  const now = new Date();
  const call = {
    participantIds: [callerId, recipient._id],
    callerId,
    recipientId: recipient._id,
    type: parsed.data.type,
    status: "ringing" as const,
    startedAt: now,
  };
  const result = await db
    .collection<Omit<CallDocument, "_id">>("calls")
    .insertOne(call);

  return Response.json(
    {
      call: {
        id: result.insertedId.toString(),
        callerId: callerId.toString(),
        recipientId: recipient._id.toString(),
        participant: {
          id: recipient._id.toString(),
          username: recipient.username,
          displayName: recipient.displayName,
        },
        type: call.type,
        status: call.status,
        startedAt: call.startedAt.toISOString(),
      } satisfies CallView,
    },
    { status: 201 },
  );
}
