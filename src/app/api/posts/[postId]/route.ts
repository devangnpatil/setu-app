import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { checkRateLimit } from "@/lib/rate-limit";
import { getPostViewCounts } from "@/lib/post-views";
import type { PostDocument, PostView, UserDocument } from "@/lib/types";

type Params = { params: Promise<{ postId: string }> };

function parsePostId(value: string) {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
}

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { postId } = await params;
  const parsedPostId = parsePostId(postId);
  if (!parsedPostId) return apiError(i18n.errors.invalidPost, 400);

  const db = await getDb();
  const post = await db
    .collection<PostDocument>("posts")
    .findOne({ _id: parsedPostId });
  if (!post) return apiError(i18n.errors.postNotFound, 404);

  const viewerId = new ObjectId(session.user.id);
  await db.collection("postViews").updateOne(
    { postId: parsedPostId, userId: viewerId },
    { $set: { createdAt: new Date() } },
    { upsert: true },
  );

  const [author, liked, followRelation, viewCounts] = await Promise.all([
    db.collection<UserDocument>("users").findOne({ _id: post.authorId }),
    db.collection("likes").findOne({ postId: parsedPostId, userId: viewerId }),
    db.collection("follows").findOne({
      followerId: viewerId,
      followingId: post.authorId,
    }),
    getPostViewCounts(db, [parsedPostId]),
  ]);
  if (!author) return apiError(i18n.errors.userNotFound, 404);

  const item: PostView = {
    id: post._id.toString(),
    text: post.text,
    ...(post.mediaUrl ? { mediaUrl: post.mediaUrl } : {}),
    createdAt: post.createdAt.toISOString(),
    likeCount: post.likeCount,
    commentCount: post.commentCount,
    viewCount: viewCounts.get(post._id.toString()) ?? 0,
    likedByViewer: Boolean(liked),
    author: {
      id: author._id.toString(),
      username: author.username,
      displayName: author.displayName,
      isFollowing: Boolean(followRelation),
    },
  };

  return Response.json({ item });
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
