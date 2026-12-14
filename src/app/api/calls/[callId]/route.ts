import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError, readJson } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import type { CallDocument } from "@/lib/types";

type Params = { params: Promise<{ callId: string }> };

function parseCallId(value: string) {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { callId } = await params;
  const parsedCallId = parseCallId(callId);
  if (!parsedCallId) return apiError(i18n.errors.invalidCall, 400);

  const body = await readJson(request);
  const action = body?.action;
  if (action !== "join" && action !== "end") {
    return apiError(i18n.errors.invalidCallAction, 400);
  }

  const db = await getDb();
  const viewerId = new ObjectId(session.user.id);
  const calls = db.collection<CallDocument>("calls");
  const call = await calls.findOne({
    _id: parsedCallId,
    participantIds: viewerId,
  });
  if (!call) return apiError(i18n.errors.callNotFound, 404);

  if (action === "join") {
    if (call.status !== "ringing") {
      return Response.json({ ok: true, status: call.status });
    }
    await calls.updateOne(
      { _id: parsedCallId, status: "ringing" },
      { $set: { status: "active" } },
    );
    return Response.json({ ok: true, status: "active" });
  }

  const endedAt = new Date();
  const durationSeconds = Math.max(
    0,
    Math.round((endedAt.getTime() - call.startedAt.getTime()) / 1000),
  );
  await calls.updateOne(
    { _id: parsedCallId },
    {
      $set: {
        status: "ended",
        endedAt,
        durationSeconds,
      },
    },
  );

  return Response.json({
    ok: true,
    status: "ended",
    endedAt: endedAt.toISOString(),
    durationSeconds,
  });
}
