import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { apiError } from "@/lib/api";
import { i18n } from "@/lib/i18n";
import type {
  ConversationDocument,
  HistoryView,
  PostDocument,
  PostViewRecord,
  UserDocument,
} from "@/lib/types";

type ActivityFilter = "all" | "posts" | "conversations" | "activity";

function preview(value: string, limit = 160) {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= limit) return normalized;
  return `${normalized.slice(0, limit).trimEnd()}…`;
}

function parseFilter(value: string | null): ActivityFilter {
  if (
    value === "posts" ||
    value === "conversations" ||
    value === "activity"
  ) {
    return value;
  }
  return "all";
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError(i18n.errors.signIn, 401);

  const url = new URL(request.url);
  const filter = parseFilter(url.searchParams.get("filter"));
  const cursor = url.searchParams.get("cursor");
  let before = new Date();

  if (cursor) {
    before = new Date(cursor);
    if (Number.isNaN(before.getTime())) {
      return apiError(i18n.errors.invalidCursor, 400);
    }
  }

  const db = await getDb();
  const viewerId = new ObjectId(session.user.id);
  const beforeQuery = { $lt: before };
  const limit = 20;

  const [postViews, conversations, likes, comments, follows] =
    await Promise.all([
      filter === "all" || filter === "posts"
        ? db
            .collection<PostViewRecord>("postViews")
            .find({ userId: viewerId, createdAt: beforeQuery })
            .sort({ createdAt: -1 })
            .limit(limit)
            .toArray()
        : [],
      filter === "all" || filter === "conversations"
        ? db
            .collection<ConversationDocument>("conversations")
            .find({
              participantIds: viewerId,
              updatedAt: beforeQuery,
            })
            .sort({ updatedAt: -1 })
            .limit(limit)
            .toArray()
        : [],
      filter === "all" || filter === "activity"
        ? db
            .collection("likes")
            .find({ userId: viewerId, createdAt: beforeQuery })
            .sort({ createdAt: -1 })
            .limit(limit)
            .toArray()
        : [],
      filter === "all" || filter === "activity"
        ? db
            .collection("comments")
            .find({ authorId: viewerId, createdAt: beforeQuery })
            .sort({ createdAt: -1 })
            .limit(limit)
            .toArray()
        : [],
      filter === "all" || filter === "activity"
        ? db
            .collection("follows")
            .find({ followerId: viewerId, createdAt: beforeQuery })
            .sort({ createdAt: -1 })
            .limit(limit)
            .toArray()
        : [],
    ]);

  const postIds = [
    ...postViews.map((view) => view.postId),
    ...likes.map((like) => like.postId as ObjectId),
    ...comments.map((comment) => comment.postId as ObjectId),
  ];
  const posts = await db
    .collection<PostDocument>("posts")
    .find({ _id: { $in: postIds } })
    .toArray();
  const postMap = new Map(posts.map((post) => [post._id.toString(), post]));

  const conversationParticipantIds = conversations.flatMap((conversation) =>
    conversation.participantIds.filter((id) => !id.equals(viewerId)),
  );
  const relatedUserIds = [
    ...conversationParticipantIds,
    ...follows.map((follow) => follow.followingId as ObjectId),
  ];
  const users = await db
    .collection<UserDocument>("users")
    .find({ _id: { $in: relatedUserIds } })
    .toArray();
  const userMap = new Map(users.map((user) => [user._id.toString(), user]));

  const historyItems: HistoryView[] = [];

  for (const view of postViews) {
    const post = postMap.get(view.postId.toString());
    if (!post) continue;
    historyItems.push({
      id: `post-${view._id.toString()}`,
      kind: "post",
      title: "Viewed a post",
      description: preview(post.text),
      href: `/home#${post._id.toString()}`,
      createdAt: view.createdAt.toISOString(),
    });
  }

  for (const conversation of conversations) {
    const participantId = conversation.participantIds.find(
      (id) => !id.equals(viewerId),
    );
    const participant = participantId
      ? userMap.get(participantId.toString())
      : undefined;
    if (!participant) continue;
    historyItems.push({
      id: `conversation-${conversation._id.toString()}`,
      kind: "conversation",
      title: `Conversation with @${participant.username}`,
      description:
        preview(conversation.lastMessageText ?? "") ||
        "Open your recent conversation.",
      href: `/chat?user=${participant.username}`,
      createdAt: conversation.updatedAt.toISOString(),
    });
  }

  for (const like of likes) {
    const post = postMap.get((like.postId as ObjectId).toString());
    if (!post) continue;
    historyItems.push({
      id: `like-${like._id.toString()}`,
      kind: "like",
      title: "Liked a post",
      description: preview(post.text),
      href: `/home#${post._id.toString()}`,
      createdAt: like.createdAt.toISOString(),
    });
  }

  for (const comment of comments) {
    const post = postMap.get((comment.postId as ObjectId).toString());
    if (!post) continue;
    historyItems.push({
      id: `comment-${comment._id.toString()}`,
      kind: "comment",
      title: "Commented on a post",
      description: preview(comment.text as string),
      href: `/home#${post._id.toString()}`,
      createdAt: comment.createdAt.toISOString(),
    });
  }

  for (const follow of follows) {
    const target = userMap.get(
      (follow.followingId as ObjectId).toString(),
    );
    if (!target) continue;
    historyItems.push({
      id: `follow-${follow._id.toString()}`,
      kind: "follow",
      title: `Followed @${target.username}`,
      description: target.displayName,
      href: `/profile/${target.username}`,
      createdAt: follow.createdAt.toISOString(),
    });
  }

  historyItems.sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const items = historyItems.slice(0, limit);
  const last = items[items.length - 1];

  return Response.json({
    items,
    nextCursor:
      items.length === limit && last
        ? last.createdAt
        : null,
  });
}
