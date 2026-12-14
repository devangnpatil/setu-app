"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { PublicUser } from "@/lib/types";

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
        setError("Could not load your follow list.");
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
      setError("Could not update your follow.");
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
          <h1>Follow</h1>
          <p className="muted">Manage the people you follow and your followers.</p>
        </div>
      </section>

      <div className="follow-tabs" role="tablist" aria-label="Follow lists">
        {(["following", "followers"] as FollowMode[]).map((item) => (
          <button
            type="button"
            role="tab"
            key={item}
            aria-selected={mode === item}
            className={mode === item ? "active" : undefined}
            onClick={() => changeMode(item)}
          >
            {item === "following" ? "Following" : "Followers"}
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
          Loading…
        </div>
      ) : users.length === 0 ? (
        <div className="empty-state">
          <h2>{mode === "following" ? "Not following anyone" : "No followers yet"}</h2>
          <p>
            {mode === "following"
              ? "Find people on Explore to start building your network."
              : "When people follow you, they will appear here."}
          </p>
          {mode === "following" && (
            <Link className="button button-primary" href="/search">
              Explore Setu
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
                {user.isFollowing ? "Following" : "Follow"}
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
              {loadingMore ? "Loading…" : "Load more"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
