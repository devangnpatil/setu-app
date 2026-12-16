"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import type { PostView, ProfileReplyView, PublicUser } from "@/lib/types";
import { formatRelativeDate } from "@/lib/date";
import { NavIcon } from "@/components/icons";
import { i18n } from "@/lib/i18n";
import { EmojiText } from "@/components/emoji-text";
import { DeleteConfirmModal } from "@/components/delete-confirm-modal";

type Tab =
  (typeof i18n.profile.tabs)[keyof typeof i18n.profile.tabs];

function formatViewCount(value: number) {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  })
    .format(value)
    .toUpperCase();
}

function formatJoined(value?: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

function formatBirthdate(value?: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
}

export function ProfileView({ username }: { username: string }) {
  const { data: session } = useSession();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [posts, setPosts] = useState<PostView[]>([]);
  const [replies, setReplies] = useState<ProfileReplyView[]>([]);
  const [postCount, setPostCount] = useState(0);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>(
    i18n.profile.tabs.posts,
  );
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [followError, setFollowError] = useState("");
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const load = useCallback(
    async (nextCursor?: string) => {
      if (nextCursor) setLoadingMore(true);
      const params = new URLSearchParams();
      if (nextCursor) params.set("cursor", nextCursor);
      if (activeTab === i18n.profile.tabs.replies) params.set("tab", "replies");
      if (activeTab === i18n.profile.tabs.media) params.set("tab", "media");
      const query = params.size > 0 ? `?${params.toString()}` : "";
      const response = await fetch(`/api/users/${username}${query}`);
      if (nextCursor) setLoadingMore(false);
      if (!response.ok) {
        setError(i18n.profile.loadError);
        setLoading(false);
        return;
      }
      const data = await response.json();
      setUser(data.user);
      setPostCount(data.postCount);
      setFollowerCount(data.followerCount);
      setFollowingCount(data.followingCount);
      setIsFollowing(data.isFollowing);
      if (activeTab === i18n.profile.tabs.replies) {
        setReplies((current) =>
          nextCursor ? [...current, ...data.replies] : data.replies,
        );
      } else {
        setPosts((current) =>
          nextCursor ? [...current, ...data.items] : data.items,
        );
      }
      setCursor(data.nextCursor);
      setLoading(false);
    },
    [activeTab, username],
  );

  useEffect(() => {
    const timeout = setTimeout(() => load(), 0);
    return () => clearTimeout(timeout);
  }, [load]);

  async function toggleFollow() {
    if (!user) return;
    setFollowBusy(true);
    setFollowError("");
    const nextFollowing = !isFollowing;
    setIsFollowing(nextFollowing);
    setFollowerCount((count) => count + (nextFollowing ? 1 : -1));

    const response = await fetch(`/api/users/${user.username}/follow`, {
      method: nextFollowing ? "POST" : "DELETE",
    });
    setFollowBusy(false);

    if (!response.ok) {
      setIsFollowing(!nextFollowing);
      setFollowerCount((count) => count + (nextFollowing ? -1 : 1));
      setFollowError(i18n.profile.followError);
    }

  }

  async function deletePost(postId: string) {
    setDeletingPostId(postId);
    setError("");
    const response = await fetch(`/api/posts/${postId}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setError(i18n.posts.deleteError);
      setDeletingPostId(null);
      return;
    }
    setPosts((current) => current.filter((post) => post.id !== postId));
    setPostCount((count) => Math.max(0, count - 1));
    setDeletingPostId(null);
    setDeleteTargetId(null);
  }

  if (loading) {
    return (
      <div className="loading-state">{i18n.profile.loading}</div>
    );
  }
  if (error) {
    return (
      <>
        <div className="notice notice-error" role="alert">
          {error}
        </div>
        {followError && (
          <div className="notice notice-error profile-follow-error" role="alert">
            {followError}
          </div>
        )}
      </>
    );
  }
  if (!user) return null;

  const isOwnProfile = session?.user?.username === user.username;
  const tabs: Tab[] = [
    i18n.profile.tabs.posts,
    i18n.profile.tabs.replies,
    i18n.profile.tabs.reposts,
    i18n.profile.tabs.media,
  ];

  return (
    <div className="profile-page">
      <div className="profile-main">
        <header className="profile-titlebar">
          <Link href="/home" aria-label={i18n.profile.backToHome}>
            ←
          </Link>
          <div>
            <h1>{user.displayName}</h1>
            <span>{postCount} posts</span>
          </div>
        </header>

        <section className="profile-hero" aria-label={`${user.displayName}'s profile`}>
          <div className="profile-cover" aria-hidden="true">
            <span>SETU</span>
          </div>
          <div className="profile-identity">
            <div className="profile-avatar" aria-hidden="true">
              {user.displayName.charAt(0).toUpperCase()}
            </div>
            {isOwnProfile && (
              <Link
                className="button button-secondary profile-action"
                href="/profile/edit"
              >
                {i18n.profile.edit}
              </Link>
            )}
            {!isOwnProfile && (
              <div className="profile-actions">
                <button
                  className={
                    isFollowing
                      ? "button button-secondary profile-action"
                      : "button button-primary profile-action"
                  }
                  type="button"
                  onClick={toggleFollow}
                  disabled={followBusy}
                >
                  {followBusy
                    ? i18n.common.saving
                    : isFollowing
                      ? i18n.common.following
                      : i18n.common.follow}
                </button>
                <Link
                  className="button button-secondary profile-action"
                  href={`/chat?user=${encodeURIComponent(user.username)}`}
                >
                  Message
                </Link>
              </div>
            )}
          </div>

          <div className="profile-details">
            <h2>{user.displayName}</h2>
            <p className="profile-username">@{user.username}</p>
            {user.bio && <p className="profile-bio">{user.bio}</p>}
            {user.location && (
              <p className="profile-meta">
                <span aria-hidden="true">⌖</span> {user.location}
              </p>
            )}
            {user.website && (
              <a
                className="profile-meta profile-link"
                href={user.website}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span aria-hidden="true">↗</span> {user.website}
              </a>
            )}
            {user.workExperience && (
              <p className="profile-meta">
                <span aria-hidden="true">▣</span> {user.workExperience}
              </p>
            )}
            {user.birthdate && (
              <p className="profile-meta">
                <span aria-hidden="true">◇</span> Born{" "}
                {formatBirthdate(user.birthdate)}
              </p>
            )}
            {user.joinedAt && (
              <p className="profile-meta">
                <span aria-hidden="true">◷</span> Joined {formatJoined(user.joinedAt)}
              </p>
            )}
            <div className="profile-counts">
              <span>
                <strong>{postCount}</strong> Posts
              </span>
              <span>
                <strong>{followerCount}</strong> Followers
              </span>
              <span>
                <strong>{followingCount}</strong> Following
              </span>
            </div>
          </div>
        </section>

        <div
          className="profile-tabs"
          role="tablist"
          aria-label={i18n.profile.profileSections}
        >
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              className={activeTab === tab ? "active" : undefined}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === i18n.profile.tabs.replies ? (
          replies.length === 0 ? (
            <div className="empty-state">
              <h2>No replies yet</h2>
              <p>{user.displayName} has not replied to any posts.</p>
            </div>
          ) : (
            <div className="profile-post-list">
              {replies.map((reply) => (
                <article className="profile-post profile-reply" key={reply.id}>
                  <div className="profile-post-author">
                    <Link
                      className="avatar post-author-avatar"
                      href={`/profile/${reply.author.username}`}
                    >
                      {reply.author.displayName.charAt(0).toUpperCase()}
                    </Link>
                    <div>
                      <Link
                        className="post-author-link"
                        href={`/profile/${reply.author.username}`}
                      >
                        {reply.author.displayName}
                      </Link>
                      <span className="muted">
                        @{reply.author.username} ·{" "}
                        {formatRelativeDate(reply.createdAt)}
                      </span>
                    </div>
                  </div>
                  <p className="profile-reply-text">{reply.text}</p>
                  <Link
                    className="profile-reply-context"
                    href={`/posts/${reply.post.id}`}
                  >
                    <span className="profile-reply-context-author">
                      Replying to @{reply.post.author.username}
                    </span>
                    <span className="profile-reply-context-text">
                      {reply.post.text}
                    </span>
                  </Link>
                </article>
              ))}
              {cursor && (
                <button
                  className="button button-secondary load-more"
                  type="button"
                  onClick={() => load(cursor)}
                  disabled={loadingMore}
                >
                  {loadingMore
                    ? i18n.common.loading
                    : i18n.common.loadMore}
                </button>
              )}
            </div>
          )
        ) : activeTab !== i18n.profile.tabs.posts &&
          activeTab !== i18n.profile.tabs.media ? (
          <div className="empty-state">
            <h2>No {activeTab.toLowerCase()} yet</h2>
            <p>{user.displayName} has not added any {activeTab.toLowerCase()}.</p>
          </div>
        ) : posts.length === 0 ? (
          <div className="empty-state">
            <h2>No posts yet</h2>
            <p>{user.displayName} has not published anything.</p>
          </div>
        ) : (
          <div className="profile-post-list">
            {posts.map((post) => (
              <article className="profile-post" key={post.id}>
                <div className="profile-post-author">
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
                    <span className="muted">
                      @{post.author.username} ·{" "}
                      {formatRelativeDate(post.createdAt)}
                    </span>
                  </div>
                  {isOwnProfile && (
                    <button
                      type="button"
                      className="button button-secondary post-delete-button"
                      disabled={deletingPostId === post.id}
                      aria-label={i18n.posts.deletePost}
                      title={i18n.posts.deletePost}
                      onClick={() => setDeleteTargetId(post.id)}
                    >
                      <NavIcon name="delete" size={17} />
                    </button>
                  )}
                </div>
                <DeleteConfirmModal
                  open={Boolean(deleteTargetId)}
                  busy={Boolean(deletingPostId)}
                  onCancel={() => setDeleteTargetId(null)}
                  onConfirm={() =>
                    deleteTargetId ? void deletePost(deleteTargetId) : undefined
                  }
                />
                <Link
                  className="post-text post-detail-link"
                  href={`/posts/${post.id}`}
                >
                  {post.text && <EmojiText text={post.text} />}
                </Link>
                {post.mediaUrl && (
                  <Link className="post-media-link" href={`/posts/${post.id}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="post-media" src={post.mediaUrl} alt="Post media" />
                  </Link>
                )}
                <div className="post-actions">
                  <span>{post.likeCount} likes</span>
                  <span>{post.commentCount} comments</span>
                  <span className="post-view-count">
                    <b>{formatViewCount(post.viewCount)}</b>{" "}
                    {post.viewCount === 1
                      ? i18n.common.view
                      : i18n.common.views}
                  </span>
                </div>
              </article>
            ))}
            {cursor && (
              <button
                className="button button-secondary load-more"
                type="button"
                onClick={() => load(cursor)}
                disabled={loadingMore}
              >
                {loadingMore
                  ? i18n.common.loading
                  : i18n.common.loadMore}
              </button>
            )}
          </div>
        )}
      </div>

      <aside
        className="profile-discovery"
        aria-label={i18n.profile.profileDiscovery}
      >
        <div className="discovery-card">
          <p className="eyebrow">Discover</p>
          <h2>Find your people</h2>
          <p className="muted">
            Search for people by username or display name.
          </p>
          <Link className="button button-primary" href="/search">
            Explore Setu
          </Link>
        </div>
        <div className="discovery-card discovery-note">
          <h2>About Setu</h2>
          <p className="muted">
            A simple place for text posts, thoughtful replies, and community.
          </p>
        </div>
      </aside>
    </div>
  );
}
