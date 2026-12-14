"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { ArticleView } from "@/lib/types";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function preview(value: string) {
  if (value.length <= 320) return value;
  return `${value.slice(0, 320).trimEnd()}…`;
}

export function ArticleFeed() {
  const [articles, setArticles] = useState<ArticleView[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const load = useCallback(async (nextCursor?: string) => {
    if (nextCursor) setLoadingMore(true);
    setError("");

    const params = nextCursor ? `?cursor=${nextCursor}` : "";
    const response = await fetch(`/api/articles${params}`);
    if (!response.ok) {
      setError("Could not load articles.");
      setLoading(false);
      setLoadingMore(false);
      return;
    }

    const data = await response.json();
    setArticles((current) =>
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

  async function publish(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/articles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body }),
    });

    if (!response.ok) {
      setError("Could not publish your article.");
      return;
    }

    const data = await response.json();
    setArticles((current) => [data.item, ...current]);
    setTitle("");
    setBody("");
  }

  return (
    <div>
      <form className="composer article-composer" onSubmit={publish}>
        <label htmlFor="article-title">Article title</label>
        <input
          id="article-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          minLength={3}
          maxLength={120}
          placeholder="Give your story a clear title"
          required
        />
        <label htmlFor="article-body">Your story</label>
        <textarea
          id="article-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          minLength={1}
          maxLength={10_000}
          rows={10}
          placeholder="Write a longer read for your community…"
          required
        />
        <div className="composer-footer">
          <span className={body.length > 9_500 ? "count warning" : "count"}>
            {body.length}/10,000
          </span>
          <button
            type="submit"
            className="button button-primary"
            disabled={
              title.trim().length < 3 ||
              !body.trim() ||
              body.length > 10_000
            }
          >
            Publish article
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
          Loading articles…
        </div>
      ) : articles.length === 0 ? (
        <div className="empty-state">
          <h2>No articles yet</h2>
          <p>Publish the first longer read for your community.</p>
        </div>
      ) : (
        <div className="article-list">
          {articles.map((article) => (
            <article className="article-card" key={article.id}>
              <div className="article-meta">
                <span className="avatar">
                  {article.author.displayName.charAt(0)}
                </span>
                <span>
                  <strong>{article.author.displayName}</strong>
                  <small>
                    @{article.author.username} · {formatDate(article.createdAt)}
                  </small>
                </span>
              </div>
              <Link href={`/articles/${article.id}`} className="article-link">
                <h2>{article.title}</h2>
                <p>{preview(article.body)}</p>
                <div className="article-card-stats">
                  <span>{article.viewCount} views</span>
                  <span>{article.likeCount} likes</span>
                  <span>{article.commentCount} comments</span>
                </div>
                <span>Read article</span>
              </Link>
            </article>
          ))}
          {cursor && (
            <button
              type="button"
              className="button button-secondary load-more"
              disabled={loadingMore}
              onClick={() => void load(cursor)}
            >
              {loadingMore ? "Loading…" : "Load more"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
