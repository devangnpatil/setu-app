"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import type { CommentView, PostView } from "@/lib/types";
import { formatRelativeDate } from "@/lib/date";
import { i18n } from "@/lib/i18n";
import { EmojiText } from "@/components/emoji-text";
import { NavIcon } from "@/components/icons";
import { DeleteConfirmModal } from "@/components/delete-confirm-modal";

export function PostDetail({ initialPost }: { initialPost: PostView }) {
  const { data: session } = useSession();
  const post = initialPost;
  const [liked, setLiked] = useState(initialPost.likedByViewer);
  const [likeCount, setLikeCount] = useState(initialPost.likeCount);
  const [commentCount, setCommentCount] = useState(initialPost.commentCount);
  const [comments, setComments] = useState<CommentView[]>([]);
  const [commentCursor, setCommentCursor] = useState<string | null>(null);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [isFollowing, setIsFollowing] = useState(
    initialPost.author.isFollowing ?? false,
  );
  const [followBusy, setFollowBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState("");

  const loadComments = useCallback(
    async (cursor?: string) => {
      setCommentsLoading(true);
      setError("");
      const params = cursor ? `?cursor=${cursor}` : "";
      const response = await fetch(`/api/posts/${post.id}/comments${params}`);
      setCommentsLoading(false);
      if (!response.ok) {
        setError(i18n.posts.loadCommentsError);
        return;
      }
      const data = await response.json();
      setComments((current) =>
        cursor ? [...current, ...data.items] : data.items,
      );
      setCommentCursor(data.nextCursor);
    },
    [post.id],
  );

  useEffect(() => {
    const timeout = setTimeout(() => void loadComments(), 0);
    return () => clearTimeout(timeout);
  }, [loadComments]);

  async function toggleLike() {
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikeCount((count) => count + (nextLiked ? 1 : -1));
    setError("");
    const response = await fetch(`/api/posts/${post.id}/like`, {
      method: nextLiked ? "POST" : "DELETE",
    });
    if (!response.ok) {
      setLiked(!nextLiked);
      setLikeCount((count) => count + (nextLiked ? -1 : 1));
      setError(i18n.posts.updateLikeError);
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
      setError(i18n.posts.updateFollowError);
    }
    setFollowBusy(false);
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
      setError(i18n.posts.addCommentError);
      return;
    }
    const data = await response.json();
    setComments((current) => [data.item, ...current]);
    setCommentCount((count) => count + 1);
    setCommentText("");
  }

  async function deletePost() {
    setDeleteBusy(true);
    setError("");
    const response = await fetch(`/api/posts/${post.id}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setError(i18n.posts.deleteError);
      setDeleteBusy(false);
      return;
    }
    setDeleted(true);
  }

  if (deleted) {
    return (
      <div className="empty-state">
        <h2>{i18n.posts.deletePost}</h2>
        <Link className="button button-primary" href="/home">
          Back to feed
        </Link>
      </div>
    );
  }

  return (
    <article className="post-card post-detail-card">
      <Link className="article-back" href="/home">
        &larr; Back to feed
      </Link>
      <div className="post-head">
        <Link
          className="avatar post-author-avatar"
          href={`/profile/${post.author.username}`}
        >
          {post.author.displayName.charAt(0).toUpperCase()}
        </Link>
        <div>
          <Link className="post-author-link" href={`/profile/${post.author.username}`}>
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
              onClick={() => setDeleteConfirmOpen(true)}
            >
              <NavIcon name="delete" size={17} />
            </button>
          ) : (
            <button
              type="button"
              className={isFollowing ? "button button-secondary post-follow-button" : "button button-primary post-follow-button"}
              disabled={followBusy}
              onClick={toggleFollow}
            >
              {followBusy ? i18n.common.saving : isFollowing ? i18n.common.following : i18n.common.follow}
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
      <p className="post-text">
        {post.text && <EmojiText text={post.text} />}
      </p>
      {post.mediaUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="post-media post-detail-media"
          src={post.mediaUrl}
          alt="Post media"
        />
      )}
      {error && <div className="notice notice-error" role="alert">{error}</div>}
      <div className="post-actions">
        <button
          className={liked ? "action active" : "action"}
          type="button"
          aria-pressed={liked}
          onClick={toggleLike}
        >
          <span className="action-heart" aria-hidden="true">
            <NavIcon name="heart" size={21} filled={liked} />
          </span>
          {likeCount}
        </button>
        <span className="action">
          <NavIcon name="comment" size={21} />
          {commentCount}
        </span>
        <span className="post-view-count">
          <b>{post.viewCount}</b> {post.viewCount === 1 ? i18n.common.view : i18n.common.views}
        </span>
      </div>
      <div className="comments-panel">
        <h2>{i18n.common.comments}</h2>
        <form className="comment-form" onSubmit={addComment}>
          <label className="sr-only" htmlFor={`comment-detail-${post.id}`}>
            {i18n.posts.addComment}
          </label>
          <textarea
            id={`comment-detail-${post.id}`}
            value={commentText}
            onChange={(event) => setCommentText(event.target.value)}
            maxLength={280}
            rows={2}
            placeholder={i18n.posts.addCommentPlaceholder}
            required
          />
          <button
            type="submit"
            className="button button-secondary"
            disabled={!commentText.trim()}
          >
            {i18n.posts.reply}
          </button>
        </form>
        {commentsLoading && comments.length === 0 && (
          <p className="muted">{i18n.posts.loadingComments}</p>
        )}
        {!commentsLoading && comments.length === 0 && (
          <p className="muted">{i18n.posts.noComments}</p>
        )}
        <div className="comment-list">
          {comments.map((comment) => (
            <div className="comment" key={comment.id}>
              <strong>{comment.author.displayName}</strong>{" "}
              <span className="muted">@{comment.author.username}</span>
              <p><EmojiText text={comment.text} /></p>
              <time dateTime={comment.createdAt}>
                {formatRelativeDate(comment.createdAt)}
              </time>
            </div>
          ))}
        </div>
        {commentCursor && (
          <button
            type="button"
            className="button button-ghost"
            onClick={() => void loadComments(commentCursor)}
            disabled={commentsLoading}
          >
            {commentsLoading ? i18n.common.loading : i18n.common.loadMore}
          </button>
        )}
      </div>
    </article>
  );
}
