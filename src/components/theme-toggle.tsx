"use client";

import { useSyncExternalStore } from "react";
import { i18n } from "@/lib/i18n";

type Theme = "light" | "dark";

const storageKey = "setu-theme";
const themeChangeEvent = "setu-theme-change";

function subscribe(callback: () => void) {
  window.addEventListener(themeChangeEvent, callback);
  return () => window.removeEventListener(themeChangeEvent, callback);
}

function getThemeSnapshot(): Theme | null {
  const current = document.documentElement.dataset.theme;
  return current === "light" || current === "dark" ? current : null;
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useSyncExternalStore(
    subscribe,
    getThemeSnapshot,
    () => null,
  );

  function toggleTheme() {
    if (!theme) return;

    const nextTheme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.style.colorScheme = nextTheme;
    window.dispatchEvent(new Event(themeChangeEvent));

    try {
      window.localStorage.setItem(storageKey, nextTheme);
    } catch (error) {
      console.warn(i18n.theme.saveError, error);
    }
  }

  const label =
    theme === "dark"
      ? i18n.theme.switchToLight
      : theme === "light"
        ? i18n.theme.switchToDark
        : i18n.theme.theme;

  return (
    <div className={`theme-toggle ${className}`}>
      <button
        type="button"
        className="theme-toggle-button"
        aria-label={label}
        title={label}
        disabled={!theme}
        onClick={toggleTheme}
      >
        {theme === "dark" ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 15.4A9 9 0 0 1 8.6 3 9 9 0 1 0 21 15.4Z" />
          </svg>
        )}
        <span className="theme-toggle-label">{label}</span>
      </button>
    </div>
  );
}
