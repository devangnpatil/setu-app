import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError, readJson, validationError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import { checkRateLimit } from "@/lib/rate-limit";
import { postSchema } from "@/lib/validation";
import { getPostViewCounts } from "@/lib/post-views";
import type { PostDocument, PostView, UserDocument } from "@/lib/types";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);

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
  const viewerId = new ObjectId(session.user.id);
  const feed = url.searchParams.get("feed");
  const followingRelations =
    feed === "following"
      ? await db
          .collection("follows")
          .find({ followerId: viewerId })
          .toArray()
      : [];
  const feedFollowingIds = followingRelations.map(
    (follow) => follow.followingId,
  );
  const query = {
    ...(feed === "following"
      ? { authorId: { $in: feedFollowingIds } }
      : {}),
    ...(cursorId ? { _id: { $lt: cursorId } } : {}),
  };
  const posts = await db
    .collection<PostDocument>("posts")
    .find(query)
    .sort({ createdAt: -1, _id: -1 })
    .limit(20)
    .toArray();

  if (posts.length > 0) {
    const viewedAt = new Date();
    await db.collection("postViews").bulkWrite(
      posts.map((post) => ({
        updateOne: {
          filter: { postId: post._id, userId: viewerId },
          update: { $set: { createdAt: viewedAt } },
          upsert: true,
        },
      })),
    );
  }
  const viewCounts = await getPostViewCounts(
    db,
    posts.map((post) => post._id),
  );

  const authorIds = [...new Set(posts.map((post) => post.authorId.toString()))];
  const authors = await db
    .collection<UserDocument>("users")
    .find({ _id: { $in: authorIds.map((id) => new ObjectId(id)) } })
    .toArray();
  const authorMap = new Map(
    authors.map((author) => [
      author._id.toString(),
      {
        id: author._id.toString(),
        username: author.username,
        displayName: author.displayName,
      },
    ]),
  );

  const liked = await db
    .collection("likes")
    .find({
      userId: new ObjectId(session.user.id),
      postId: { $in: posts.map((post) => post._id) },
    })
    .toArray();
  const likedIds = new Set(liked.map((like) => like.postId.toString()));
  const follows = await db
    .collection("follows")
    .find({
      followerId: viewerId,
      followingId: {
        $in: authorIds.map((id) => new ObjectId(id)),
      },
    })
    .toArray();
  const followingIds = new Set(
    follows.map((follow) => follow.followingId.toString()),
  );

  const items: PostView[] = posts.map((post) => ({
    id: post._id.toString(),
    text: post.text,
    ...(post.mediaUrl ? { mediaUrl: post.mediaUrl } : {}),
    createdAt: post.createdAt.toISOString(),
    likeCount: post.likeCount,
    commentCount: post.commentCount,
    viewCount: viewCounts.get(post._id.toString()) ?? 0,
    likedByViewer: likedIds.has(post._id.toString()),
    author: authorMap.get(post.authorId.toString()) ?? {
      id: post.authorId.toString(),
      username: "unknown",
      displayName: "Unknown user",
    },
  }));
  for (const item of items) {
    item.author.isFollowing = followingIds.has(item.author.id);
  }

  return Response.json({
    items,
    nextCursor:
      posts.length === 20 ? posts[posts.length - 1]._id.toString() : null,
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);

  if (
    !(await checkRateLimit(
      "create-post",
      session.user.id,
      20,
      60_000,
    ))
  ) {
    return apiError("You are posting too quickly. Please slow down.", 429);
  }

  const body = await readJson(request);
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const db = await getDb();
  const post = {
    authorId: new ObjectId(session.user.id),
    text: parsed.data.text,
    ...(parsed.data.mediaUrl ? { mediaUrl: parsed.data.mediaUrl } : {}),
    likeCount: 0,
    commentCount: 0,
    viewCount: 0,
    createdAt: new Date(),
  };
  const result = await db
    .collection<Omit<PostDocument, "_id">>("posts")
    .insertOne(post);

  return Response.json(
    {
      item: {
        id: result.insertedId.toString(),
        text: post.text,
        ...(post.mediaUrl ? { mediaUrl: post.mediaUrl } : {}),
        createdAt: post.createdAt.toISOString(),
        likeCount: 0,
        commentCount: 0,
        viewCount: 0,
        likedByViewer: false,
        author: {
          id: session.user.id,
          username: session.user.username,
          displayName: session.user.name ?? session.user.username,
        },
      } satisfies PostView,
    },
    { status: 201 },
  );
}

