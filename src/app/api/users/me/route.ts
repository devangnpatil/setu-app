import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError, readJson, validationError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { checkRateLimit } from "@/lib/rate-limit";
import { profileSchema } from "@/lib/validation";

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);

  if (
    !(await checkRateLimit(
      "update-profile",
      session.user.id,
      10,
      60_000,
    ))
  ) {
    return apiError("Too many profile updates. Please try again later.", 429);
  }

  const body = await readJson(request);
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const db = await getDb();
  const userId = new ObjectId(session.user.id);

  const result = await db.collection("users").findOneAndUpdate(
    { _id: userId },
    {
      $set: {
        displayName: parsed.data.displayName,
        bio: parsed.data.bio,
        location: parsed.data.location,
        website: parsed.data.website,
        workExperience: parsed.data.workExperience,
        birthdate: parsed.data.birthdate,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );

  if (!result) return apiError("Profile not found.", 404);

  return Response.json({
    user: {
      id: result._id.toString(),
      username: result.username,
      displayName: result.displayName,
      bio: result.bio,
      location: result.location,
      website: result.website,
      workExperience: result.workExperience,
      birthdate: result.birthdate,
    },
  });
}

