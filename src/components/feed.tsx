"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import EmojiPicker, {
  EmojiStyle,
  type EmojiClickData,
} from "emoji-picker-react";
import type { CommentView, PostView } from "@/lib/types";
import { formatRelativeDate } from "@/lib/date";
import { NavIcon } from "@/components/icons";
import { i18n } from "@/lib/i18n";
import { EmojiText } from "@/components/emoji-text";

const maxSourceImageBytes = 2 * 1024 * 1024;
const maxCompressedImageBytes = 1_000_000;

async function compressImage(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2048 / Math.max(image.width, image.height));
    let width = Math.max(1, Math.round(image.width * scale));
    let height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image compression is unavailable.");

    for (let resizeAttempt = 0; resizeAttempt < 8; resizeAttempt += 1) {
      canvas.width = width;
      canvas.height = height;
      context.clearRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);

      for (const quality of [0.82, 0.72, 0.62, 0.52, 0.42, 0.32]) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/webp", quality),
        );
        if (!blob || blob.type !== "image/webp") {
          throw new Error("This browser cannot compress images to WebP.");
        }
        if (blob.size <= maxCompressedImageBytes) {
          return await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === "string") resolve(reader.result);
              else reject(new Error("Could not read the compressed image."));
            };
            reader.onerror = () =>
              reject(new Error("Could not read the compressed image."));
            reader.readAsDataURL(blob);
          });
        }
      }

      width = Math.max(1, Math.floor(width * 0.8));
      height = Math.max(1, Math.floor(height * 0.8));
    }
  } finally {
    image.close();
  }
  throw new Error("This image could not be compressed below 1 MB.");
}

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
      setError(i18n.posts.updateLikeError);
    }
  }

  async function toggleFollow() {
    setFollowBusy(true);
    setError("");
    const nextFollowing = !isFollowing;
    setIsFollowing(nextFollowing);

    const response = await fetch(`/api/users/${post.author.username}/follow`, {
      method: nextFollowing ? "POST" : "DELETE",
    });
    if (!response.ok) {
      setIsFollowing(!nextFollowing);
      setError(i18n.posts.updateFollowError);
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
      setError(i18n.posts.deleteError);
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
      setError(i18n.posts.loadCommentsError);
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
      setError(i18n.posts.addCommentError);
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
              aria-label={i18n.posts.deletePost}
              title={i18n.posts.deletePost}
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
                ? i18n.common.saving
                : isFollowing
                  ? i18n.common.following
                  : i18n.common.follow}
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
      <Link className="post-text post-detail-link" href={`/posts/${post.id}`}>
        {post.text && <EmojiText text={post.text} />}
      </Link>
      {post.mediaUrl && (
        <Link className="post-media-link" href={`/posts/${post.id}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="post-media"
            src={post.mediaUrl}
            alt="Post media"
          />
        </Link>
      )}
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
          aria-label={liked ? i18n.posts.unlikeAria : i18n.posts.likeAria}
          title={liked ? i18n.posts.unlikeAria : i18n.posts.likeAria}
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
          aria-label={i18n.posts.showCommentsAria}
          title={i18n.posts.showCommentsAria}
          onClick={openComments}
        >
          <NavIcon name="comment" size={21} />
          {post.commentCount}
        </button>
        <span className="post-view-count">
          <b>{formatViewCount(post.viewCount)}</b>{" "}
          {post.viewCount === 1 ? i18n.common.view : i18n.common.views}
        </span>
      </div>
      {commentsOpen && (
        <div className="comments-panel">
          <form className="comment-form" onSubmit={addComment}>
            <label className="sr-only" htmlFor={`comment-${post.id}`}>
              {i18n.posts.addComment}
            </label>
            <textarea
              id={`comment-${post.id}`}
              value={commentText}
              onChange={(event) => setCommentText(event.target.value)}
              maxLength={280}
              rows={2}
              placeholder={i18n.posts.addCommentPlaceholder}
              required
            />
            <button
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
                <strong>{comment.author.displayName}</strong>
                <span className="muted">@{comment.author.username}</span>
                <p>
                  <EmojiText text={comment.text} />
                </p>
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
              {commentsLoading ? i18n.common.loading : i18n.common.loadMore}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

export function Feed() {
  const { data: session } = useSession();
  const [activeFeed, setActiveFeed] = useState<"for-you" | "following">(
    "for-you",
  );
  const [posts, setPosts] = useState<PostView[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [paginationError, setPaginationError] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaBusy, setMediaBusy] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const loadRequestRef = useRef(0);
  const loadingMoreRef = useRef(false);
  const paginationSentinelRef = useRef<HTMLDivElement>(null);

  const load = useCallback(
    async (nextCursor?: string) => {
      if (nextCursor && loadingMoreRef.current) return;
      const requestId = ++loadRequestRef.current;
      if (nextCursor) {
        loadingMoreRef.current = true;
        setLoadingMore(true);
      }
      const params = new URLSearchParams({ feed: activeFeed });
      if (nextCursor) params.set("cursor", nextCursor);
      try {
        const response = await fetch(`/api/posts?${params.toString()}`);
        if (requestId !== loadRequestRef.current) return;
        if (!response.ok) {
          setError(i18n.posts.loadError);
          setLoading(false);
          if (nextCursor) setPaginationError(true);
          return;
        }
        const data = await response.json();
        if (requestId !== loadRequestRef.current) return;
        setPosts((current) =>
          nextCursor ? [...current, ...data.items] : data.items,
        );
        setCursor(data.nextCursor);
        setLoading(false);
        setPaginationError(false);
      } catch {
        if (requestId !== loadRequestRef.current) return;
        setError(i18n.posts.loadError);
        setLoading(false);
        if (nextCursor) setPaginationError(true);
      } finally {
        if (nextCursor && requestId === loadRequestRef.current) {
          loadingMoreRef.current = false;
          setLoadingMore(false);
        }
      }
    },
    [activeFeed],
  );

  useEffect(() => {
    const timeout = setTimeout(() => load(), 0);
    return () => clearTimeout(timeout);
  }, [load]);

  useEffect(() => {
    const sentinel = paginationSentinelRef.current;
    if (
      !sentinel ||
      !cursor ||
      loading ||
      loadingMore ||
      paginationError ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void load(cursor);
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [cursor, load, loading, loadingMore, paginationError]);

  useEffect(() => {
    if (!emojiOpen) return;

    function closeOnOutsideClick(event: MouseEvent) {
      if (
        emojiPickerRef.current &&
        !emojiPickerRef.current.contains(event.target as Node)
      ) {
        setEmojiOpen(false);
      }
    }

    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [emojiOpen]);

  async function createPost(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, mediaUrl }),
    });
    if (!response.ok) {
      setError(i18n.posts.publishError);
      return;
    }

    const data = await response.json();
    setPosts((current) => [data.item, ...current]);
    setText("");
    setMediaUrl("");
    setEmojiOpen(false);
  }

  function addEmoji(emoji: string) {
    setText(
      (current) =>
        `${current}${current && !current.endsWith(" ") ? " " : ""}${emoji}`,
    );
    setEmojiOpen(false);
  }

  function selectEmoji(emojiData: EmojiClickData) {
    addEmoji(emojiData.emoji);
  }

  async function selectMedia(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/gif", "image/webp"].includes(
        file.type,
      )
    ) {
      setError("Choose a JPEG, PNG, GIF, or WebP image.");
      return;
    }
    if (file.size > maxSourceImageBytes) {
      setError("Images must be smaller than 2 MB.");
      return;
    }

    setMediaBusy(true);
    setError("");
    try {
      setMediaUrl(await compressImage(file));
    } catch (compressionError) {
      setError(
        compressionError instanceof Error
          ? compressionError.message
          : "Could not compress the selected image.",
      );
    } finally {
      setMediaBusy(false);
    }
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

  function changeFeed(feed: "for-you" | "following") {
    if (feed === activeFeed) return;
    loadRequestRef.current += 1;
    loadingMoreRef.current = false;
    setActiveFeed(feed);
    setPosts([]);
    setCursor(null);
    setLoading(true);
    setLoadingMore(false);
    setPaginationError(false);
    setError("");
  }

  return (
    <div className="content-column">
      <div className="home-feed-tabs" role="tablist" aria-label="Post feeds">
        <button
          type="button"
          role="tab"
          aria-selected={activeFeed === "for-you"}
          className={activeFeed === "for-you" ? "active" : undefined}
          onClick={() => changeFeed("for-you")}
        >
          {i18n.posts.feedForYou}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeFeed === "following"}
          className={activeFeed === "following" ? "active" : undefined}
          onClick={() => changeFeed("following")}
        >
          {i18n.posts.feedFollowing}
        </button>
      </div>
      <form className="composer" onSubmit={createPost}>
        <div className="composer-main">
          <Link
            className="avatar composer-avatar"
            href={
              session?.user?.username
                ? `/profile/${session.user.username}`
                : "/profile"
            }
            aria-label={
              session?.user?.name
                ? `${session.user.name}'s avatar`
                : "Your avatar"
            }
          >
            {(session?.user?.name ?? session?.user?.username ?? "U")
              .charAt(0)
              .toUpperCase()}
          </Link>
          <textarea
            id="post-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={280}
            rows={3}
            placeholder={i18n.posts.createPrompt}
          />
        </div>
        {mediaUrl && (
          <div className="composer-media-preview">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaUrl} alt="Selected post image" />
            <button
              type="button"
              className="composer-media-remove"
              aria-label="Remove selected image"
              onClick={() => setMediaUrl("")}
            >
              ×
            </button>
          </div>
        )}
        <div className="composer-footer">
          <div className="composer-tools" ref={emojiPickerRef}>
            <button
              type="button"
              className="composer-emoji-button"
              aria-label={i18n.posts.emoji}
              title={i18n.posts.emoji}
              aria-expanded={emojiOpen}
              onClick={() => setEmojiOpen((open) => !open)}
            >
              <span aria-hidden="true">☺</span>
            </button>
            {emojiOpen && (
              <div
                className="composer-emoji-picker"
                role="dialog"
                aria-label={i18n.posts.emojiPickerLabel}
              >
                <EmojiPicker
                  onEmojiClick={selectEmoji}
                  emojiStyle={EmojiStyle.APPLE}
                  colorScheme="auto"
                  height={320}
                  width={320}
                  searchPlaceholder={i18n.posts.emojiSearchPlaceholder}
                  previewConfig={{ showPreview: false }}
                  lazyLoadEmojis
                />
              </div>
            )}
            <label className="composer-media-button" title="Add image">
              <input
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                aria-label="Add image"
                onChange={selectMedia}
              />
              <NavIcon name="image" size={20} />
            </label>
            <span className={text.length > 260 ? "count warning" : "count"}>
              {text.length}/280
            </span>
          </div>
          <button
            className="button button-primary"
            disabled={mediaBusy || (!text.trim() && !mediaUrl) || text.length > 280}
          >
            {i18n.posts.post}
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
          {i18n.posts.loadingFeed}
        </div>
      ) : posts.length === 0 ? (
        <div className="empty-state">
          <h2>{i18n.posts.feedQuiet}</h2>
          <p>{i18n.posts.feedEmpty}</p>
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
        </div>
      )}
      {cursor && !loading && (
        <div
          ref={paginationSentinelRef}
          className="feed-pagination"
          aria-busy={loadingMore}
        >
          {loadingMore && (
            <span className="feed-pagination-status" role="status">
              <span className="feed-spinner" aria-hidden="true" />
              {i18n.common.loading}
            </span>
          )}
          <button
            className="button button-ghost feed-load-more"
            type="button"
            onClick={() => {
              setError("");
              void load(cursor);
            }}
            disabled={loadingMore}
          >
            {loadingMore ? i18n.common.loading : i18n.common.loadMore}
          </button>
        </div>
      )}
    </div>
  );
}
