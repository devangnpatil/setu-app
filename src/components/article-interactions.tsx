"use client";

import { useCallback, useState } from "react";
import type { CommentView } from "@/lib/types";
import { NavIcon } from "@/components/icons";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function ArticleInteractions({
  articleId,
  initialViewCount,
  initialLikeCount,
  initialLiked,
  initialCommentCount,
}: {
  articleId: string;
  initialViewCount: number;
  initialLikeCount: number;
  initialLiked: boolean;
  initialCommentCount: number;
}) {
  const [liked, setLiked] = useState(initialLiked);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [commentCount, setCommentCount] = useState(initialCommentCount);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<CommentView[]>([]);
  const [commentCursor, setCommentCursor] = useState<string | null>(null);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);
  const [error, setError] = useState("");

  async function toggleLike() {
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikeCount((count) => count + (nextLiked ? 1 : -1));
    setError("");

    const response = await fetch(`/api/articles/${articleId}/like`, {
      method: nextLiked ? "POST" : "DELETE",
    });
    if (!response.ok) {
      setLiked(!nextLiked);
      setLikeCount((count) => count + (nextLiked ? -1 : 1));
      setError("Could not update your like.");
    }
  }

  const loadComments = useCallback(
    async (nextCursor?: string) => {
      setCommentsLoading(true);
      setError("");
      const params = nextCursor ? `?cursor=${nextCursor}` : "";
      const response = await fetch(
        `/api/articles/${articleId}/comments${params}`,
      );
      setCommentsLoading(false);

      if (!response.ok) {
        setError("Could not load comments.");
        return;
      }

      const data = await response.json();
      setComments((current) =>
        nextCursor ? [...current, ...data.items] : data.items,
      );
      setCommentCursor(data.nextCursor);
    },
    [articleId],
  );

  async function openComments() {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next && comments.length === 0) await loadComments();
  }

  async function addComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const response = await fetch(`/api/articles/${articleId}/comments`, {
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
    setCommentCount((count) => count + 1);
    setCommentText("");
  }

  async function copyLink() {
    setError("");
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      setError("Could not copy the article link.");
    }
  }

  return (
    <div className="article-interactions">
      <div className="article-stats">
        <span>{initialViewCount} views</span>
        <span>{likeCount} likes</span>
        <span>{commentCount} comments</span>
      </div>
      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}
      <div className="article-actions">
        <button
          type="button"
          className={liked ? "action active" : "action"}
          aria-pressed={liked}
          aria-label={liked ? "Unlike article" : "Like article"}
          title={liked ? "Unlike article" : "Like article"}
          onClick={toggleLike}
        >
          <span className="action-heart" aria-hidden="true">
            <NavIcon name="heart" size={21} filled={liked} />
          </span>
        </button>
        <button
          type="button"
          className="action"
          aria-expanded={commentsOpen}
          aria-label="Show comments"
          title="Show comments"
          onClick={openComments}
        >
          <NavIcon name="comment" size={21} />
        </button>
        <button type="button" className="action" onClick={copyLink}>
          <span aria-hidden="true">↗</span>
          {linkCopied ? "Link copied" : "Copy link"}
        </button>
      </div>
      {commentsOpen && (
        <div className="comments-panel">
          <form className="comment-form" onSubmit={addComment}>
            <label className="sr-only" htmlFor={`article-comment-${articleId}`}>
              Add a comment
            </label>
            <textarea
              id={`article-comment-${articleId}`}
              value={commentText}
              onChange={(event) => setCommentText(event.target.value)}
              maxLength={280}
              rows={2}
              placeholder="Add a comment…"
              required
            />
            <button
              type="submit"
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
                <strong>{comment.author.displayName}</strong>{" "}
                <span className="muted">@{comment.author.username}</span>
                <p>{comment.text}</p>
                <time dateTime={comment.createdAt}>
                  {formatDate(comment.createdAt)}
                </time>
              </div>
            ))}
          </div>
          {commentCursor && (
            <button
              type="button"
              className="button button-ghost"
              disabled={commentsLoading}
              onClick={() => void loadComments(commentCursor)}
            >
              {commentsLoading ? "Loading…" : "Load more"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
