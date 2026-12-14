import Link from "next/link";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="auth-layout">
      <div className="auth-brand">
        <Link href="/" aria-label="Setu home">
          <Logo />
        </Link>
        <p>A thoughtful place to share and connect.</p>
      </div>
      <div className="auth-panel">
        <ThemeToggle className="theme-toggle-auth" />
        {children}
      </div>
    </main>
  );
}

