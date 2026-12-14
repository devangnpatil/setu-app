import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { getPostViewCounts } from "@/lib/post-views";
import type { PostDocument, PostView, PublicUser, UserDocument } from "@/lib/types";

type Params = { params: Promise<{ username: string }> };

export async function GET(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);
  const { username } = await params;
  const normalized = username.toLowerCase();
  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor");

  let cursorId: ObjectId | undefined;
  if (cursor) {
    try {
      cursorId = new ObjectId(cursor);
    } catch {
      return apiError(i18n.errors.invalidCursor, 400);
    }
  }

  const db = await getDb();
  const user = await db.collection<UserDocument>("users").findOne({
    username: normalized,
  });
  if (!user) return apiError(i18n.errors.profileNotFound, 404);

  const posts = await db
    .collection<PostDocument>("posts")
    .find({
      authorId: user._id,
      ...(cursorId ? { _id: { $lt: cursorId } } : {}),
    })
    .sort({ createdAt: -1, _id: -1 })
    .limit(20)
    .toArray();

  const liked = await db
    .collection("likes")
    .find({
      userId: new ObjectId(session.user.id),
      postId: { $in: posts.map((post) => post._id) },
    })
    .toArray();
  const likedIds = new Set(liked.map((like) => like.postId.toString()));
  const viewCounts = await getPostViewCounts(
    db,
    posts.map((post) => post._id),
  );

  const publicUser: PublicUser = {
    id: user._id.toString(),
    username: user.username,
    displayName: user.displayName,
    bio: user.bio,
    location: user.location,
    website: user.website,
    workExperience: user.workExperience,
    birthdate: user.birthdate,
    joinedAt: user.createdAt.toISOString(),
  };
  const viewerId = new ObjectId(session.user.id);
  const [followerCount, followingCount, followRelation] = await Promise.all([
    db.collection("follows").countDocuments({ followingId: user._id }),
    db.collection("follows").countDocuments({ followerId: user._id }),
    db.collection("follows").findOne({
      followerId: viewerId,
      followingId: user._id,
    }),
  ]);
  const items: PostView[] = posts.map((post) => ({
    id: post._id.toString(),
    text: post.text,
    createdAt: post.createdAt.toISOString(),
    likeCount: post.likeCount,
    commentCount: post.commentCount,
    viewCount: viewCounts.get(post._id.toString()) ?? 0,
    likedByViewer: likedIds.has(post._id.toString()),
    author: publicUser,
  }));

  return Response.json({
    user: publicUser,
    followerCount,
    followingCount,
    isFollowing: Boolean(followRelation),
    postCount: await db
      .collection<PostDocument>("posts")
      .countDocuments({ authorId: user._id }),
    items,
    nextCursor:
      posts.length === 20 ? posts[posts.length - 1]._id.toString() : null,
  });
}
