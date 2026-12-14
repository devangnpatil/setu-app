import { createHash, randomBytes } from "crypto";
import { getDb } from "@/lib/db";
import { apiError, readJson, validationError } from "@/lib/api";
import { sendPasswordResetEmail } from "@/lib/email";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { forgotPasswordSchema } from "@/lib/validation";

export async function POST(request: Request) {
  if (
    !(await checkRateLimit(
      "forgot-password",
      getClientIdentifier(request),
      5,
      3_600_000,
    ))
  ) {
    return apiError("Too many requests. Please try again later.", 429);
  }

  const body = await readJson(request);
  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const db = await getDb();
  const user = await db.collection("users").findOne({
    email: parsed.data.email,
  });

  if (user) {
    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 30 * 60_000);

    await db.collection("passwordResetTokens").insertOne({
      userId: user._id,
      tokenHash,
      expiresAt,
      usedAt: null,
    });

    try {
      await sendPasswordResetEmail(user.email, token);
    } catch (error) {
      console.error("Password reset email failed", error);
    }
  }

  return Response.json({
    ok: true,
    message: "If that email exists, a reset link has been sent.",
  });
}

