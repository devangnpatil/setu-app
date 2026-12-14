"use client";

import { useState } from "react";
import Link from "next/link";
import type { PublicUser } from "@/lib/types";

type ExploreTab = "Explore" | "Trending" | "News" | "Sports" | "Entertainment";

const tabs: ExploreTab[] = [
  "Explore",
  "Trending",
  "News",
  "Sports",
  "Entertainment",
];

export function SearchUsers() {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<ExploreTab>("Explore");

  async function search(nextCursor?: string) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ q: query });
    if (nextCursor) params.set("cursor", nextCursor);
    const response = await fetch(`/api/users/search?${params}`);
    setLoading(false);
    if (!response.ok) {
      setError("Could not complete your search.");
      return;
    }
    const data = await response.json();
    setUsers((current) =>
      nextCursor ? [...current, ...data.items] : data.items,
    );
    setCursor(data.nextCursor);
    setSearched(true);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUsers([]);
    search();
  }

  return (
    <div className="explore-page">
      <section className="page-heading">
        <div>
          <p className="eyebrow">Discover Setu</p>
          <h1>Explore</h1>
          <p className="muted">Find people and conversations that interest you.</p>
        </div>
      </section>

      <div className="explore-tabs" role="tablist" aria-label="Explore sections">
        {tabs.map((tab) => (
          <button
            type="button"
            role="tab"
            key={tab}
            aria-selected={activeTab === tab}
            className={activeTab === tab ? "active" : undefined}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      <form className="search-form" onSubmit={submit}>
        <label className="sr-only" htmlFor="search-query">
          Search people
        </label>
        <input
          id="search-query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          maxLength={50}
          placeholder="Search people…"
          required
        />
        <button className="button button-primary" disabled={!query.trim()}>
          Search
        </button>
      </form>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {activeTab === "Explore" ? (
        <>
          {loading && users.length === 0 && (
            <div className="loading-state" role="status">
              Searching…
            </div>
          )}
          {!loading && searched && users.length === 0 && (
            <div className="empty-state">
              <h2>No people found</h2>
              <p>Try another username or name.</p>
            </div>
          )}
          {users.length > 0 && (
            <div className="user-list">
              {users.map((user) => (
                <Link
                  className="user-card"
                  href={`/profile/${user.username}`}
                  key={user.id}
                >
                  <div className="avatar" aria-hidden="true">
                    {user.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <strong>{user.displayName}</strong>
                    <span className="muted">@{user.username}</span>
                  </div>
                  <span aria-hidden="true">→</span>
                </Link>
              ))}
              {cursor && (
                <button
                  className="button button-secondary load-more"
                  type="button"
                  onClick={() => search(cursor)}
                  disabled={loading}
                >
                  {loading ? "Loading…" : "Load more"}
                </button>
              )}
            </div>
          )}
          {!searched && !loading && (
            <div className="empty-state">
              <h2>Find people on Setu</h2>
              <p>Search by username or display name.</p>
            </div>
          )}
        </>
      ) : (
        <div className="empty-state">
          <h2>{activeTab} is coming soon</h2>
          <p>
            Curated {activeTab.toLowerCase()} conversations will appear here.
          </p>
        </div>
      )}
    </div>
  );
}
