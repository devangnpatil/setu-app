import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError, readJson } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import type {
  CallDocument,
  CallSignalDocument,
} from "@/lib/types";

type Params = { params: Promise<{ callId: string }> };

function parseCallId(value: string) {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
}

async function getParticipantCall(
  callId: ObjectId,
  viewerId: ObjectId,
) {
  const db = await getDb();
  const call = await db.collection<CallDocument>("calls").findOne({
    _id: callId,
    participantIds: viewerId,
  });
  return call ? { db, call } : null;
}

export async function GET(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { callId } = await params;
  const parsedCallId = parseCallId(callId);
  if (!parsedCallId) return apiError(i18n.errors.invalidCall, 400);

  const url = new URL(request.url);
  const after = url.searchParams.get("after");
  let afterDate: Date | undefined;
  if (after) {
    afterDate = new Date(after);
    if (Number.isNaN(afterDate.getTime())) {
      return apiError(i18n.errors.invalidSignalCursor, 400);
    }
  }

  const viewerId = new ObjectId(session.user.id);
  const result = await getParticipantCall(parsedCallId, viewerId);
  if (!result) return apiError(i18n.errors.callNotFound, 404);

  const signals = await result.db
    .collection<CallSignalDocument>("callSignals")
    .find({
      callId: parsedCallId,
      recipientId: viewerId,
      ...(afterDate ? { createdAt: { $gt: afterDate } } : {}),
    })
    .sort({ createdAt: 1, _id: 1 })
    .limit(50)
    .toArray();

  return Response.json({
    items: signals.map((signal) => ({
      id: signal._id.toString(),
      type: signal.type,
      payload: signal.payload,
      createdAt: signal.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { callId } = await params;
  const parsedCallId = parseCallId(callId);
  if (!parsedCallId) return apiError(i18n.errors.invalidCall, 400);

  const body = await readJson(request);
  if (
    !body ||
    (body.type !== "offer" &&
      body.type !== "answer" &&
      body.type !== "candidate") ||
    body.payload === undefined
  ) {
    return apiError(i18n.errors.invalidCallSignal, 400);
  }

  const viewerId = new ObjectId(session.user.id);
  const result = await getParticipantCall(parsedCallId, viewerId);
  if (!result) return apiError(i18n.errors.callNotFound, 404);
  const recipientId = result.call.callerId.equals(viewerId)
    ? result.call.recipientId
    : result.call.callerId;

  await result.db
    .collection<Omit<CallSignalDocument, "_id">>("callSignals")
    .insertOne({
      callId: parsedCallId,
      senderId: viewerId,
      recipientId,
      type: body.type,
      payload: body.payload,
      createdAt: new Date(),
    });

  return Response.json({ ok: true });
}
