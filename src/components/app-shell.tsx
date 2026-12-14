"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Logo } from "@/components/logo";
import { NavIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { notificationsUpdatedEvent } from "@/components/notification-list";
import { i18n } from "@/lib/i18n";

const navigation = [
  { label: i18n.nav.home, href: "/home", icon: "home" },
  { label: i18n.nav.explore, href: "/search", icon: "explore" },
  { label: i18n.nav.notifications, href: "/notifications", icon: "notification" },
  { label: i18n.nav.follow, href: "/follow", icon: "follow" },
  { label: i18n.nav.chat, href: "/chat", icon: "chat" },
  { label: i18n.nav.calls, href: "/calls", icon: "calls" },
  { label: i18n.nav.history, href: "/history", icon: "history" },
  { label: i18n.nav.articles, href: "/articles", icon: "articles" },
  { label: i18n.nav.profile, href: "/profile", icon: "profile" },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;

    let active = true;
    async function loadUnreadCount() {
      const response = await fetch("/api/notifications?countOnly=true");
      if (!response.ok || !active) return;
      const data = await response.json();
      setUnreadCount(data.unreadCount);
    }

    void loadUnreadCount();
    window.addEventListener(notificationsUpdatedEvent, loadUnreadCount);
    return () => {
      active = false;
      window.removeEventListener(notificationsUpdatedEvent, loadUnreadCount);
    };
  }, [session?.user?.id]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/home" className="brand-link">
          <Logo />
        </Link>
        <nav className="primary-nav" aria-label={i18n.nav.primaryNavigation}>
          {navigation.map((item) => {
            const active =
              item.href === "/profile"
                ? pathname.startsWith("/profile")
                : pathname === item.href;
            return (
              <Link
                href={item.href}
                key={item.href}
                className={active ? "active" : undefined}
                aria-current={active ? "page" : undefined}
              >
                <NavIcon name={item.icon} />
                <span>{item.label}</span>
                {item.icon === "notification" && unreadCount > 0 && (
                  <span className="notification-badge">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          {session?.user?.username && (
            <span className="sidebar-user">
              @{session.user.username}
            </span>
          )}
          <ThemeToggle className="theme-toggle-sidebar" />
          <button
            className="button button-ghost logout-button"
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            {i18n.auth.logout}
          </button>
        </div>
      </aside>
      <main className="app-main">{children}</main>
    </div>
  );
}

