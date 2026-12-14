"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Logo } from "@/components/logo";
import { NavIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";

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

