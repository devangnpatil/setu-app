"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import type { CommentView, PostView } from "@/lib/types";
import { formatRelativeDate } from "@/lib/date";
import { NavIcon } from "@/components/icons";

function formatViewCount(value: number) {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  })
    .format(value)
    .toUpperCase();
}
import { DeleteConfirmModal } from "@/components/delete-confirm-modal";

function PostCard({
  post,
  onCommentAdded,
  onPostDeleted,
}: {
  post: PostView;
  onCommentAdded: (postId: string) => void;
  onPostDeleted: (postId: string) => void;
}) {
  const { data: session } = useSession();
  const [liked, setLiked] = useState(post.likedByViewer);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<CommentView[]>([]);
  const [commentCursor, setCommentCursor] = useState<string | null>(null);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [isFollowing, setIsFollowing] = useState(
    post.author.isFollowing ?? false,
  );
  const [followBusy, setFollowBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [error, setError] = useState("");

  async function toggleLike() {
    setError("");
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikeCount((count) => count + (nextLiked ? 1 : -1));
    const response = await fetch(`/api/posts/${post.id}/like`, {
      method: nextLiked ? "POST" : "DELETE",
    });
    if (!response.ok) {
      setLiked(!nextLiked);
      setLikeCount((count) => count + (nextLiked ? -1 : 1));
      setError("Could not update your like.");
    }

  }

  async function toggleFollow() {
    setFollowBusy(true);
    setError("");
    const nextFollowing = !isFollowing;
    setIsFollowing(nextFollowing);

    const response = await fetch(
      `/api/users/${post.author.username}/follow`,
      { method: nextFollowing ? "POST" : "DELETE" },
    );
    if (!response.ok) {
      setIsFollowing(!nextFollowing);
      setError("Could not update your follow.");
    }
    setFollowBusy(false);
  }

  async function deletePost() {
    setDeleteBusy(true);
    setError("");
    const response = await fetch(`/api/posts/${post.id}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setError("Could not delete your post.");
      setDeleteBusy(false);
      return;
    }
    onPostDeleted(post.id);
  }

  async function loadComments(cursor?: string) {
    setCommentsLoading(true);
    setError("");
    const params = cursor ? `?cursor=${cursor}` : "";
    const response = await fetch(`/api/posts/${post.id}/comments${params}`);
    setCommentsLoading(false);
    if (!response.ok) {
      setError("Could not load comments.");
      return;
    }
    const data = await response.json();
    setComments((current) =>
      cursor ? [...current, ...data.items] : data.items,
    );
    setCommentCursor(data.nextCursor);
  }

  async function openComments() {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next && comments.length === 0) await loadComments();
  }

  async function addComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const response = await fetch(`/api/posts/${post.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: commentText }),
    });
    if (!response.ok) {
      setError("Could not add your comment.");
      return;
    }
    const data = await response.json();
    setComments((current) => [data.item, ...current]);
    setCommentText("");
    onCommentAdded(post.id);
  }

  return (
    <article className="post-card">
      <div className="post-head">
        <Link
          className="avatar post-author-avatar"
          href={`/profile/${post.author.username}`}
          aria-label={`View ${post.author.displayName}'s profile`}
        >
          {post.author.displayName.charAt(0).toUpperCase()}
        </Link>
        <div>
          <Link
            className="post-author-link"
            href={`/profile/${post.author.username}`}
          >
            {post.author.displayName}
          </Link>
          <span className="muted">@{post.author.username}</span>
        </div>
        <div className="post-head-actions">
          {session?.user?.id === post.author.id ? (
            <button
              type="button"
              className="button button-secondary post-delete-button"
              disabled={deleteBusy}
              aria-label="Delete post"
              title="Delete post"
              onClick={() => setDeleteConfirmOpen(true)}
            >
              <NavIcon name="delete" size={17} />
            </button>
          ) : (
            <button
              type="button"
              className={
                isFollowing
                  ? "button button-secondary post-follow-button"
                  : "button button-primary post-follow-button"
              }
              disabled={followBusy}
              onClick={toggleFollow}
            >
              {followBusy
                ? "Saving…"
                : isFollowing
                  ? "Following"
                  : "Follow"}
            </button>
          )}
          <time dateTime={post.createdAt}>
            {formatRelativeDate(post.createdAt)}
          </time>
        </div>
      </div>
      <DeleteConfirmModal
        open={deleteConfirmOpen}
        busy={deleteBusy}
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={() => void deletePost()}
      />
      <p className="post-text">{post.text}</p>
      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}
      <div className="post-actions">
        <button
          className={liked ? "action active" : "action"}
          type="button"
          aria-pressed={liked}
          aria-label={liked ? "Unlike post" : "Like post"}
          title={liked ? "Unlike post" : "Like post"}
          onClick={toggleLike}
        >
          <span className="action-heart" aria-hidden="true">
            <NavIcon name="heart" size={21} filled={liked} />
          </span>
          {likeCount}
        </button>
        <button
          className="action"
          type="button"
          aria-expanded={commentsOpen}
          aria-label="Show comments"
          title="Show comments"
          onClick={openComments}
        >
          <NavIcon name="comment" size={21} />
          {post.commentCount}
        </button>
        <span className="post-view-count">
          <b>{formatViewCount(post.viewCount)}</b>{" "}
          {post.viewCount === 1 ? "View" : "Views"}
        </span>
      </div>
      {commentsOpen && (
        <div className="comments-panel">
          <form className="comment-form" onSubmit={addComment}>
            <label className="sr-only" htmlFor={`comment-${post.id}`}>
              Add a comment
            </label>
            <textarea
              id={`comment-${post.id}`}
              value={commentText}
              onChange={(event) => setCommentText(event.target.value)}
              maxLength={280}
              rows={2}
              placeholder="Add a comment…"
              required
            />
            <button
              className="button button-secondary"
              disabled={!commentText.trim()}
            >
              Reply
            </button>
          </form>
          {commentsLoading && comments.length === 0 && (
            <p className="muted">Loading comments…</p>
          )}
          {!commentsLoading && comments.length === 0 && (
            <p className="muted">No comments yet. Start the conversation.</p>
          )}
          <div className="comment-list">
            {comments.map((comment) => (
              <div className="comment" key={comment.id}>
                <strong>{comment.author.displayName}</strong>
                <span className="muted">@{comment.author.username}</span>
                <p>{comment.text}</p>
              </div>
            ))}
          </div>
          {commentCursor && (
            <button
              className="button button-ghost"
              type="button"
              onClick={() => loadComments(commentCursor)}
              disabled={commentsLoading}
            >
              {commentsLoading ? "Loading…" : "Load more"}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

export function Feed() {
  const [posts, setPosts] = useState<PostView[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");

  const load = useCallback(async (nextCursor?: string) => {
    if (nextCursor) setLoadingMore(true);
    const params = nextCursor ? `?cursor=${nextCursor}` : "";
    const response = await fetch(`/api/posts${params}`);
    if (nextCursor) setLoadingMore(false);
    if (!response.ok) {
      setError("Could not load the feed.");
      setLoading(false);
      return;
    }
    const data = await response.json();
    setPosts((current) =>
      nextCursor ? [...current, ...data.items] : data.items,
    );
    setCursor(data.nextCursor);
    setLoading(false);
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => load(), 0);
    return () => clearTimeout(timeout);
  }, [load]);

  async function createPost(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) {
      setError("Could not publish your post.");
      return;
    }

    const data = await response.json();
    setPosts((current) => [data.item, ...current]);
    setText("");
  }

  function postDeleted(postId: string) {
    setPosts((current) => current.filter((post) => post.id !== postId));
  }

  function commentAdded(postId: string) {
    setPosts((current) =>
      current.map((post) =>
        post.id === postId
          ? { ...post, commentCount: post.commentCount + 1 }
          : post,
      ),
    );
  }

  return (
    <div className="content-column">
      <section className="page-heading">
        <div>
          <p className="eyebrow">Your community</p>
          <h1>Home</h1>
          <p className="muted">Share a thought and see what is happening.</p>
        </div>
      </section>
      <form className="composer" onSubmit={createPost}>
        <textarea
          id="post-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={280}
          rows={4}
          placeholder="What is on your mind?"
          required
        />
        <div className="composer-footer">
          <span className={text.length > 260 ? "count warning" : "count"}>
            {text.length}/280
          </span>
          <button
            className="button button-primary"
            disabled={!text.trim() || text.length > 280}
          >
            Post
          </button>
        </div>
      </form>
      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}
      {loading ? (
        <div className="loading-state" role="status">
          Loading the feed…
        </div>
      ) : posts.length === 0 ? (
        <div className="empty-state">
          <h2>The feed is quiet</h2>
          <p>Be the first to publish something.</p>
        </div>
      ) : (
        <div className="post-list">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onCommentAdded={commentAdded}
              onPostDeleted={postDeleted}
            />
          ))}
          {cursor && (
            <button
              className="button button-secondary load-more"
              type="button"
              onClick={() => load(cursor)}
              disabled={loadingMore}
            >
              {loadingMore ? "Loading…" : "Load more"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

