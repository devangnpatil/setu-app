import Link from "next/link";
import { Logo } from "@/components/logo";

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
      <div className="auth-panel">{children}</div>
    </main>
  );
}

