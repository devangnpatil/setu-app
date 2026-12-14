import type { Metadata } from "next";
import { ObjectId } from "mongodb";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { AppShell } from "@/components/app-shell";
import type { ArticleDocument, UserDocument } from "@/lib/types";

export const instant = false;

type Params = { params: Promise<{ articleId: string }> };

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(value);
}

export async function generateMetadata({
  params,
}: Params): Promise<Metadata> {
  const session = await auth();
  if (!session?.user?.id) return { title: "Article" };
  const { articleId } = await params;

  let id: ObjectId;
  try {
    id = new ObjectId(articleId);
  } catch {
    return { title: "Article" };
  }

  const article = await getDb()
    .then((db) => db.collection<ArticleDocument>("articles").findOne({ _id: id }));
  return { title: article?.title ?? "Article" };
}

export default async function ArticlePage({ params }: Params) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { articleId } = await params;

  let id: ObjectId;
  try {
    id = new ObjectId(articleId);
  } catch {
    notFound();
  }

  const db = await getDb();
  const article = await db
    .collection<ArticleDocument>("articles")
    .findOne({ _id: id });
  if (!article) notFound();

  const author = await db
    .collection<UserDocument>("users")
    .findOne({ _id: article.authorId });
  if (!author) notFound();

  return (
    <AppShell>
      <article className="article-detail">
        <Link href="/articles" className="article-back">
          ← Back to articles
        </Link>
        <p className="eyebrow">Article</p>
        <h1>{article.title}</h1>
        <div className="article-detail-meta">
          <span className="avatar">
            {author.displayName.charAt(0).toUpperCase()}
          </span>
          <span>
            <strong>{author.displayName}</strong>
            <small>
              @{author.username} · {formatDate(article.createdAt)}
            </small>
          </span>
        </div>
        <div className="article-body">{article.body}</div>
      </article>
    </AppShell>
  );
}
