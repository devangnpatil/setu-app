import { hash } from "bcryptjs";
import { MongoServerError } from "mongodb";
import { getDb } from "@/lib/db";
import { apiError, readJson, validationError } from "@/lib/api";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { signupSchema } from "@/lib/validation";
import { i18n } from "@/lib/i18n";

export async function POST(request: Request) {
  if (
    !(await checkRateLimit(
      "signup",
      getClientIdentifier(request),
      5,
      60_000,
    ))
  ) {
    return apiError(i18n.auth.tooManySignup, 429);
  }

  const body = await readJson(request);
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const db = await getDb();
  const users = db.collection("users");
  const existing = await users.findOne({
    $or: [
      { email: parsed.data.email },
      { username: parsed.data.username },
    ],
  });

  if (existing) {
    return apiError(
      existing.email === parsed.data.email
        ? i18n.auth.accountEmailInUse
        : i18n.auth.usernameInUse,
      409,
    );
  }

  const passwordHash = await hash(parsed.data.password, 12);
  const now = new Date();

  try {
    await users.insertOne({
      ...parsed.data,
      passwordHash,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    if (
      error instanceof MongoServerError &&
      error.code === 11000
    ) {
      return apiError(i18n.auth.emailOrUsernameInUse, 409);
    }
    throw error;
  }

  return Response.json({ ok: true });
}

