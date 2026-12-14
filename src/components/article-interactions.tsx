"use client";

import { useCallback, useState } from "react";
import type { CommentView } from "@/lib/types";
import { NavIcon } from "@/components/icons";
import { i18n } from "@/lib/i18n";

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
      setError(i18n.articles.updateLikeError);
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
        setError(i18n.articles.loadCommentsError);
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
      setError(i18n.articles.addReplyError);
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
      setError(i18n.articles.copyLinkError);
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
          aria-label={
            liked ? i18n.articles.unlikeAria : i18n.articles.likeAria
          }
          title={
            liked ? i18n.articles.unlikeAria : i18n.articles.likeAria
          }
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
          aria-label={i18n.articles.showCommentsAria}
          title={i18n.articles.showCommentsAria}
          onClick={openComments}
        >
          <NavIcon name="comment" size={21} />
        </button>
        <button type="button" className="action" onClick={copyLink}>
          <span aria-hidden="true">↗</span>
          {linkCopied ? i18n.common.linkCopied : i18n.common.copyLink}
        </button>
      </div>
      {commentsOpen && (
        <div className="comments-panel">
          <form className="comment-form" onSubmit={addComment}>
            <label className="sr-only" htmlFor={`article-comment-${articleId}`}>
              {i18n.articles.addReply}
            </label>
            <textarea
              id={`article-comment-${articleId}`}
              value={commentText}
              onChange={(event) => setCommentText(event.target.value)}
              maxLength={280}
              rows={2}
              placeholder={i18n.articles.addReplyPlaceholder}
              required
            />
            <button
              type="submit"
              className="button button-secondary"
              disabled={!commentText.trim()}
            >
              {i18n.articles.reply}
            </button>
          </form>
          {commentsLoading && comments.length === 0 && (
            <p className="muted">{i18n.articles.loadingComments}</p>
          )}
          {!commentsLoading && comments.length === 0 && (
            <p className="muted">{i18n.articles.noComments}</p>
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
              {commentsLoading
                ? i18n.common.loading
                : i18n.common.loadMore}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
