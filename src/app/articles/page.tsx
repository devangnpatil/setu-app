import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { ArticleFeed } from "@/components/article-feed";
import { NavIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Articles" };
export const instant = false;

export default async function ArticlesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <AppShell>
      <div className="content-column">
        <section className="section-hero">
          <div className="section-icon">
            <NavIcon name="articles" size={30} />
          </div>
          <div>
            <p className="eyebrow">Setu</p>
            <h1>Articles</h1>
            <p className="muted">
              Longer reads and stories from people in your community.
            </p>
          </div>
        </section>
        <ArticleFeed />
      </div>
    </AppShell>
  );
}
