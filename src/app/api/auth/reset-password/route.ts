import { createHash } from "crypto";
import { hash } from "bcryptjs";
import { getDb } from "@/lib/db";
import { apiError, readJson, validationError } from "@/lib/api";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { resetPasswordSchema } from "@/lib/validation";

export async function POST(request: Request) {
  if (
    !(await checkRateLimit(
      "reset-password",
      getClientIdentifier(request),
      10,
      3_600_000,
    ))
  ) {
    return apiError("Too many requests. Please try again later.", 429);
  }

  const body = await readJson(request);
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const db = await getDb();
  const tokenHash = createHash("sha256")
    .update(parsed.data.token)
    .digest("hex");

  const reset = await db.collection("passwordResetTokens").findOneAndUpdate(
    {
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { usedAt: new Date() } },
    { returnDocument: "after" },
  );

  if (!reset) {
    return apiError("This reset link is invalid or has expired.", 400);
  }

  const passwordHash = await hash(parsed.data.password, 12);
  await db.collection("users").updateOne(
    { _id: reset.userId },
    { $set: { passwordHash, updatedAt: new Date() } },
  );

  return Response.json({ ok: true });
}

