import { randomBytes } from "crypto";
import { MongoServerError } from "mongodb";
import { getDb } from "@/lib/db";
import type { UserDocument } from "@/lib/types";

type GoogleIdentity = {
  email?: string | null;
  name?: string | null;
  image?: string | null;
};

function usernameBase(identity: GoogleIdentity) {
  const source =
    identity.email?.split("@")[0] ??
    identity.name ??
    "setu_user";
  const normalized = source
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");

  if (normalized.length >= 3) return normalized.slice(0, 30);
  return `${normalized || "setu"}_user`.slice(0, 30);
}

export async function ensureGoogleUser(
  identity: GoogleIdentity,
  googleId: string,
) {
  if (!identity.email) throw new Error("Google account email is missing");

  const email = identity.email.toLowerCase();
  const db = await getDb();
  const users = db.collection<Omit<UserDocument, "_id">>("users");
  const existing = await users.findOne({ email });

  if (existing) {
    await users.updateOne(
      { _id: existing._id },
      {
        $set: {
          googleId,
          ...(identity.image ? { image: identity.image } : {}),
          updatedAt: new Date(),
        },
      },
    );
    return existing;
  }

  const base = usernameBase(identity);
  const now = new Date();

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const suffix =
      attempt === 0 ? "" : `_${randomBytes(3).toString("hex")}`;
    const username = `${base.slice(0, 30 - suffix.length)}${suffix}`;

    try {
      const result = await users.insertOne({
        email,
        username,
        displayName:
          identity.name?.trim().slice(0, 50) || username,
        googleId,
        ...(identity.image ? { image: identity.image } : {}),
        createdAt: now,
        updatedAt: now,
      });
      return await users.findOne({ _id: result.insertedId });
    } catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 11000) {
        throw error;
      }

      const concurrentUser = await users.findOne({ email });
      if (concurrentUser) return concurrentUser;
    }
  }

  throw new Error("Unable to create a unique username");
}
