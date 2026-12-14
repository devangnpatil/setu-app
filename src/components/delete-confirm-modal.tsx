"use client";

import { useEffect } from "react";
import { i18n } from "@/lib/i18n";

export function DeleteConfirmModal({
  open,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onCancel();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [busy, onCancel, open]);

  if (!open) return null;

  return (
    <div
      className="delete-modal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        className="delete-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-modal-title"
        aria-describedby="delete-modal-description"
      >
        <div className="delete-modal-icon" aria-hidden="true">
          !
        </div>
        <h2 id="delete-modal-title">{i18n.posts.deleteTitle}</h2>
        <p id="delete-modal-description">
          {i18n.posts.deleteDescription}
        </p>
        <div className="delete-modal-actions">
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={onCancel}
          >
            {i18n.common.cancel}
          </button>
          <button
            type="button"
            className="button button-danger"
            disabled={busy}
            onClick={onConfirm}
          >
            {busy
              ? i18n.common.deleting
              : i18n.posts.deleteConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}
