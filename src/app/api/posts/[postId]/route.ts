import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { checkRateLimit } from "@/lib/rate-limit";

type Params = { params: Promise<{ postId: string }> };

function parsePostId(value: string) {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { postId } = await params;
  const parsedPostId = parsePostId(postId);
  if (!parsedPostId) return apiError(i18n.errors.invalidPost, 400);

  if (
    !(await checkRateLimit(
      "delete-post",
      session.user.id,
      20,
      60_000,
    ))
  ) {
    return apiError("Too many delete requests. Please slow down.", 429);
  }

  const db = await getDb();
  const viewerId = new ObjectId(session.user.id);
  const result = await db.collection("posts").deleteOne({
    _id: parsedPostId,
    authorId: viewerId,
  });
  if (result.deletedCount !== 1) {
    return apiError(i18n.errors.onlyOwnPost, 403);
  }

  await Promise.all([
    db.collection("likes").deleteMany({ postId: parsedPostId }),
    db.collection("comments").deleteMany({ postId: parsedPostId }),
    db.collection("postViews").deleteMany({ postId: parsedPostId }),
    db.collection("notifications").deleteMany({ postId: parsedPostId }),
  ]);

  return Response.json({ ok: true });
}
