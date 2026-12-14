"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Logo } from "@/components/logo";
import { NavIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { notificationsUpdatedEvent } from "@/components/notification-list";

const navigation = [
  { label: "Home", href: "/home", icon: "home" },
  { label: "Explore", href: "/search", icon: "explore" },
  { label: "Notification", href: "/notifications", icon: "notification" },
  { label: "Follow", href: "/follow", icon: "follow" },
  { label: "Chat", href: "/chat", icon: "chat" },
  { label: "Calls", href: "/calls", icon: "calls" },
  { label: "History", href: "/history", icon: "history" },
  { label: "Articles", href: "/articles", icon: "articles" },
  { label: "Profile", href: "/profile", icon: "profile" },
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
        <nav className="primary-nav" aria-label="Primary navigation">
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
            Log out
          </button>
        </div>
      </aside>
      <main className="app-main">{children}</main>
    </div>
  );
}

