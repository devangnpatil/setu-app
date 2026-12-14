"use client";

import { useState } from "react";
import Link from "next/link";
import type { PublicUser } from "@/lib/types";
import { i18n } from "@/lib/i18n";

type ExploreTab =
  (typeof i18n.search.tabs)[keyof typeof i18n.search.tabs];

const tabs: ExploreTab[] = [
  i18n.search.tabs.explore,
  i18n.search.tabs.trending,
  i18n.search.tabs.news,
  i18n.search.tabs.sports,
  i18n.search.tabs.entertainment,
];

export function SearchUsers() {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<ExploreTab>(
    i18n.search.tabs.explore,
  );

  async function search(nextCursor?: string) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ q: query });
    if (nextCursor) params.set("cursor", nextCursor);
    const response = await fetch(`/api/users/search?${params}`);
    setLoading(false);
    if (!response.ok) {
      setError(i18n.search.error);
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
          <h1>{i18n.nav.explore}</h1>
          <p className="muted">Find people and conversations that interest you.</p>
        </div>
      </section>

      <div
        className="explore-tabs"
        role="tablist"
        aria-label={i18n.search.exploreSectionsAria}
      >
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
          {i18n.search.searchPeople}
        </label>
        <input
          id="search-query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          maxLength={50}
          placeholder={i18n.search.placeholder}
          required
        />
        <button className="button button-primary" disabled={!query.trim()}>
          {i18n.common.search}
        </button>
      </form>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {activeTab === i18n.search.tabs.explore ? (
        <>
          {loading && users.length === 0 && (
            <div className="loading-state" role="status">
              {i18n.search.searching}
            </div>
          )}
          {!loading && searched && users.length === 0 && (
            <div className="empty-state">
              <h2>{i18n.search.noPeopleTitle}</h2>
              <p>{i18n.search.noPeopleDescription}</p>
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
                  {loading
                    ? i18n.common.loading
                    : i18n.common.loadMore}
                </button>
              )}
            </div>
          )}
          {!searched && !loading && (
            <div className="empty-state">
              <h2>{i18n.search.findPeopleTitle}</h2>
              <p>{i18n.search.findPeopleDescription}</p>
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
