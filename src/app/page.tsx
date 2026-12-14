import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

export const instant = false;

export default async function LandingPage() {
  const session = await auth();
  if (session?.user?.id) redirect("/home");

  return (
    <main className="landing">
      <header className="landing-header">
        <Logo />
        <nav aria-label="Account">
          <ThemeToggle className="theme-toggle-landing" />
          <Link href="/login">Log in</Link>
          <Link className="button button-primary" href="/signup">
            Join Setu
          </Link>
        </nav>
      </header>
      <section className="hero">
        <div>
          <p className="eyebrow">A quieter social space</p>
          <h1>Share what matters. Find your people.</h1>
          <p className="hero-copy">
            Setu brings conversations, profiles, and thoughtful updates into one
            simple place.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/signup">
              Create your account
            </Link>
            <Link className="button button-secondary" href="/login">
              Log in
            </Link>
          </div>
        </div>
        <div className="hero-card" aria-hidden="true">
          <div className="hero-card-top">
            <span className="avatar">S</span>
            <span>
              <strong>Setu community</strong>
              <small>@setu</small>
            </span>
          </div>
          <p>Good conversations start with a simple thought.</p>
          <div className="hero-card-footer">♥ 128 &nbsp;&nbsp; ◌ 24</div>
        </div>
      </section>
      <section className="feature-grid" aria-label="Setu features">
        <article>
          <span>01</span>
          <h2>Share simply</h2>
          <p>Publish short text posts without the clutter.</p>
        </article>
        <article>
          <span>02</span>
          <h2>Find people</h2>
          <p>Search by username or display name.</p>
        </article>
        <article>
          <span>03</span>
          <h2>Stay connected</h2>
          <p>Like posts and join the conversation.</p>
        </article>
      </section>
    </main>
  );
}

