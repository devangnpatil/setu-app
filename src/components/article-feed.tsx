"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { ArticleView } from "@/lib/types";
import { i18n } from "@/lib/i18n";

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
  const [composerOpen, setComposerOpen] = useState(false);

  const load = useCallback(async (nextCursor?: string) => {
    if (nextCursor) setLoadingMore(true);
    setError("");

    const params = nextCursor ? `?cursor=${nextCursor}` : "";
    const response = await fetch(`/api/articles${params}`);
    if (!response.ok) {
      setError(i18n.articles.loadError);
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
      setError(i18n.articles.publishError);
      return;
    }

    const data = await response.json();
    setArticles((current) => [data.item, ...current]);
    setTitle("");
    setBody("");
    setComposerOpen(false);
  }

  function cancelCreate() {
    setTitle("");
    setBody("");
    setError("");
    setComposerOpen(false);
  }

  return (
    <div>
      {!composerOpen ? (
        <button
          type="button"
          className="button button-primary create-article-button"
          onClick={() => setComposerOpen(true)}
        >
          {i18n.articles.create}
        </button>
      ) : (
        <form className="composer article-composer" onSubmit={publish}>
          <label htmlFor="article-title">{i18n.articles.titleLabel}</label>
          <input
            id="article-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            minLength={3}
            maxLength={120}
            placeholder={i18n.articles.titlePlaceholder}
            required
          />
          <label htmlFor="article-body">{i18n.articles.bodyLabel}</label>
          <textarea
            id="article-body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            minLength={1}
            maxLength={10_000}
            rows={10}
            placeholder={i18n.articles.bodyPlaceholder}
            required
          />
          <div className="composer-footer">
            <span className={body.length > 9_500 ? "count warning" : "count"}>
              {body.length}/10,000
            </span>
            <div className="article-composer-actions">
              <button
                type="button"
                className="button button-ghost"
                onClick={cancelCreate}
              >
                {i18n.common.cancel}
              </button>
              <button
                type="submit"
                className="button button-primary"
                disabled={
                  title.trim().length < 3 ||
                  !body.trim() ||
                  body.length > 10_000
                }
              >
                {i18n.articles.publish}
              </button>
            </div>
          </div>
        </form>
      )}

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="loading-state" role="status">
          {i18n.articles.loading}
        </div>
      ) : articles.length === 0 ? (
        <div className="empty-state">
          <h2>{i18n.articles.emptyTitle}</h2>
          <p>{i18n.articles.emptyDescription}</p>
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
                <span>{i18n.articles.readArticle}</span>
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
