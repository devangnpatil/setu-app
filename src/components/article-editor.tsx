"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { i18n } from "@/lib/i18n";

export function ArticleEditor({
  articleId,
  initialTitle,
  initialBody,
  canEdit,
}: {
  articleId: string;
  initialTitle: string;
  initialBody: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState(initialBody);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    const response = await fetch(`/api/articles/${articleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body }),
    });
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      setError(data?.error ?? i18n.articles.updateError);
      setBusy(false);
      return;
    }

    setTitle(data.article.title);
    setBody(data.article.body);
    setEditing(false);
    setBusy(false);
    router.refresh();
  }

  function cancel() {
    setTitle(initialTitle);
    setBody(initialBody);
    setError("");
    setEditing(false);
  }

  return (
    <div className="article-editor">
      <div className="article-title-row">
        <h1>{title}</h1>
        {canEdit && !editing && (
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setEditing(true)}
          >
            {i18n.articles.edit}
          </button>
        )}
      </div>

      {editing ? (
        <form className="article-editor-form" onSubmit={submit}>
          {error && (
            <div className="notice notice-error" role="alert">
              {error}
            </div>
          )}
          <label htmlFor={`article-edit-title-${articleId}`}>
            {i18n.articles.titleLabel}
          </label>
          <input
            id={`article-edit-title-${articleId}`}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            minLength={3}
            maxLength={120}
            required
          />
          <label htmlFor={`article-edit-body-${articleId}`}>
            {i18n.articles.bodyLabel}
          </label>
          <textarea
            id={`article-edit-body-${articleId}`}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            minLength={1}
            maxLength={10_000}
            rows={12}
            required
          />
          <div className="article-editor-footer">
            <span className={body.length > 9_500 ? "count warning" : "count"}>
              {body.length}/10,000
            </span>
            <div>
              <button
                type="button"
                className="button button-ghost"
                disabled={busy}
                onClick={cancel}
              >
                {i18n.common.cancel}
              </button>
              <button
                type="submit"
                className="button button-primary"
                disabled={
                  busy ||
                  title.trim().length < 3 ||
                  !body.trim() ||
                  body.length > 10_000
                }
              >
                {busy ? i18n.common.saving : i18n.articles.saveChanges}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className="article-body">{body}</div>
      )}
    </div>
  );
}
