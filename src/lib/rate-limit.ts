import { getDb } from "@/lib/db";

export async function checkRateLimit(
  action: string,
  identifier: string,
  limit: number,
  windowMs = 60_000,
) {
  const db = await getDb();
  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const key = `${action}:${identifier}:${windowStart}`;
  const expiresAt = new Date(windowStart + windowMs);

  const result = await db
    .collection<{ _id: string; count: number; expiresAt: Date }>(
      "rateLimits",
    )
    .findOneAndUpdate(
    { _id: key },
    {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt },
    },
    { upsert: true, returnDocument: "after" },
    );

  return (result?.count ?? 1) <= limit;
}

export function getClientIdentifier(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

