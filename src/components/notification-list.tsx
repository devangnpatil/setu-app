"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { NotificationView } from "@/lib/types";
import { i18n } from "@/lib/i18n";

export const notificationsUpdatedEvent = "setu-notifications-updated";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function notificationText(type: NotificationView["type"]) {
  if (type === "follow") return "started following you.";
  if (type === "like") return "liked your post.";
  return "commented on your post.";
}

export function NotificationList() {
  const [items, setItems] = useState<NotificationView[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (nextCursor?: string) => {
    if (nextCursor) setLoadingMore(true);
    else setLoading(true);
    setError("");

    const params = nextCursor ? `?cursor=${nextCursor}` : "";
    const response = await fetch(`/api/notifications${params}`);
    if (!response.ok) {
      setError(i18n.notifications.loadError);
      setLoading(false);
      setLoadingMore(false);
      return;
    }

    const data = await response.json();
    setItems((current) =>
      nextCursor ? [...current, ...data.items] : data.items,
    );
    setCursor(data.nextCursor);
    setLoading(false);
    setLoadingMore(false);
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => void load(), 0);
    return () => clearTimeout(timeout);
  }, [load]);

  async function markAllRead() {
    const response = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (!response.ok) {
      setError(i18n.notifications.markReadError);
      return;
    }

    setItems((current) => current.map((item) => ({ ...item, read: true })));
    window.dispatchEvent(new Event(notificationsUpdatedEvent));
  }

  if (loading) {
    return (
      <div className="loading-state">{i18n.notifications.loading}</div>
    );
  }

  if (items.length === 0 && !error) {
    return (
      <div className="empty-state">
        <h2>{i18n.notifications.emptyTitle}</h2>
        <p>{i18n.notifications.emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="notification-panel">
      <div className="notification-toolbar">
        <p className="muted">
          {items.filter((item) => !item.read).length}{" "}
          {i18n.notifications.unread}
        </p>
        <button
          type="button"
          className="button button-secondary"
          disabled={!items.some((item) => !item.read)}
          onClick={markAllRead}
        >
          {i18n.notifications.markAllRead}
        </button>
      </div>
      {error && <p className="notice notice-error">{error}</p>}
      <div className="notification-list">
        {items.map((item) => (
          <Link
            key={item.id}
            href={`/profile/${item.actor.username}`}
            className={`notification-card${item.read ? "" : " unread"}`}
          >
            <span className="avatar">{item.actor.displayName.charAt(0)}</span>
            <span>
              <strong>{item.actor.displayName}</strong>{" "}
              {notificationText(item.type)}
              <small>{formatDate(item.createdAt)}</small>
            </span>
          </Link>
        ))}
      </div>
      {cursor && (
        <button
          type="button"
          className="button button-secondary load-more"
          disabled={loadingMore}
          onClick={() => void load(cursor)}
        >
          {loadingMore
            ? i18n.common.loading
            : i18n.common.loadMore}
        </button>
      )}
    </div>
  );
}
