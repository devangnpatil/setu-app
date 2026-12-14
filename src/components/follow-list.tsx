"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { PublicUser } from "@/lib/types";
import { i18n } from "@/lib/i18n";

type FollowMode = "following" | "followers";

export function FollowList() {
  const [mode, setMode] = useState<FollowMode>("following");
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    async (nextMode: FollowMode, nextCursor?: string) => {
      if (nextCursor) setLoadingMore(true);
      else setLoading(true);
      setError("");

      const params = new URLSearchParams({ mode: nextMode });
      if (nextCursor) params.set("cursor", nextCursor);
      const response = await fetch(`/api/follows?${params}`);
      if (nextCursor) setLoadingMore(false);
      setLoading(false);

      if (!response.ok) {
        setError(i18n.follow.loadError);
        return;
      }
      const data = await response.json();
      setUsers((current) =>
        nextCursor ? [...current, ...data.items] : data.items,
      );
      setCursor(data.nextCursor);
    },
    [],
  );

  useEffect(() => {
    const timeout = setTimeout(() => load(mode), 0);
    return () => clearTimeout(timeout);
  }, [load, mode]);

  async function toggleFollow(user: PublicUser) {
    setError("");
    const nextFollowing = !user.isFollowing;
    setUsers((current) =>
      current.map((item) =>
        item.id === user.id
          ? { ...item, isFollowing: nextFollowing }
          : item,
      ),
    );
    const response = await fetch(`/api/users/${user.username}/follow`, {
      method: nextFollowing ? "POST" : "DELETE",
    });
    if (!response.ok) {
      setUsers((current) =>
        current.map((item) =>
          item.id === user.id
            ? { ...item, isFollowing: !nextFollowing }
            : item,
        ),
      );
      setError(i18n.follow.updateError);
    } else if (mode === "following" && !nextFollowing) {
      setUsers((current) =>
        current.filter((item) => item.id !== user.id),
      );
    }
  }

  function changeMode(nextMode: FollowMode) {
    setMode(nextMode);
    setUsers([]);
    setCursor(null);
  }

  return (
    <div className="content-column">
      <section className="page-heading">
        <div>
          <p className="eyebrow">Your network</p>
          <h1>{i18n.nav.follow}</h1>
          <p className="muted">Manage the people you follow and your followers.</p>
        </div>
      </section>

      <div
        className="follow-tabs"
        role="tablist"
        aria-label={i18n.follow.followListsAria}
      >
        {(["following", "followers"] as FollowMode[]).map((item) => (
          <button
            type="button"
            role="tab"
            key={item}
            aria-selected={mode === item}
            className={mode === item ? "active" : undefined}
            onClick={() => changeMode(item)}
          >
            {item === "following"
              ? i18n.follow.followingTab
              : i18n.follow.followersTab}
          </button>
        ))}
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}
      {loading ? (
        <div className="loading-state" role="status">
          {i18n.common.loading}
        </div>
      ) : users.length === 0 ? (
        <div className="empty-state">
          <h2>
            {mode === "following"
              ? i18n.follow.notFollowingAnyone
              : i18n.follow.noFollowers}
          </h2>
          <p>
            {mode === "following"
              ? i18n.follow.notFollowingDescription
              : i18n.follow.noFollowersDescription}
          </p>
          {mode === "following" && (
            <Link className="button button-primary" href="/search">
              {i18n.follow.exploreSetu}
            </Link>
          )}
        </div>
      ) : (
        <div className="user-list">
          {users.map((user) => (
            <div className="follow-user-card" key={user.id}>
              <Link
                className="follow-user-link"
                href={`/profile/${user.username}`}
              >
                <div className="avatar" aria-hidden="true">
                  {user.displayName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <strong>{user.displayName}</strong>
                  <span className="muted">@{user.username}</span>
                </div>
              </Link>
              <button
                className={
                  user.isFollowing
                    ? "button button-secondary"
                    : "button button-primary"
                }
                type="button"
                onClick={() => toggleFollow(user)}
              >
                {user.isFollowing
                  ? i18n.common.following
                  : i18n.common.follow}
              </button>
            </div>
          ))}
          {cursor && (
            <button
              className="button button-secondary load-more"
              type="button"
              onClick={() => load(mode, cursor)}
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
  );
}
