import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { AppShell } from "@/components/app-shell";
import { PostDetail } from "@/components/post-detail";
import { getPostViewCounts } from "@/lib/post-views";
import type { PostDocument, PostView, UserDocument } from "@/lib/types";

export const instant = false;
type Params = { params: Promise<{ postId: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await params;
  return { title: "Post" };
}

export default async function PostPage({ params }: Params) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { postId } = await params;

  let id: ObjectId;
  try {
    id = new ObjectId(postId);
  } catch {
    notFound();
  }

  const db = await getDb();
  const post = await db.collection<PostDocument>("posts").findOne({ _id: id });
  if (!post) notFound();

  const viewerId = new ObjectId(session.user.id);
  await db.collection("postViews").updateOne(
    { postId: id, userId: viewerId },
    { $set: { createdAt: new Date() } },
    { upsert: true },
  );

  const [author, liked, followRelation, viewCounts] = await Promise.all([
    db.collection<UserDocument>("users").findOne({ _id: post.authorId }),
    db.collection("likes").findOne({ postId: id, userId: viewerId }),
    db.collection("follows").findOne({
      followerId: viewerId,
      followingId: post.authorId,
    }),
    getPostViewCounts(db, [id]),
  ]);
  if (!author) notFound();

  const initialPost: PostView = {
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

  return (
    <AppShell>
      <div className="content-column">
        <PostDetail initialPost={initialPost} />
      </div>
    </AppShell>
  );
}
