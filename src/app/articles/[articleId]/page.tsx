import type { Metadata } from "next";
import { ObjectId } from "mongodb";
import { MongoServerError } from "mongodb";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { AppShell } from "@/components/app-shell";
import { ArticleInteractions } from "@/components/article-interactions";
import { ArticleEditor } from "@/components/article-editor";
import type {
  ArticleDocument,
  ArticleLikeDocument,
  ArticleViewRecord,
  UserDocument,
} from "@/lib/types";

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

  const viewerId = new ObjectId(session.user.id);
  let recordedView = false;
  try {
    await db
      .collection<Omit<ArticleViewRecord, "_id">>("articleViews")
      .insertOne({
        articleId: id,
        userId: viewerId,
        createdAt: new Date(),
      });
    recordedView = true;
  } catch (error) {
    if (!(error instanceof MongoServerError) || error.code !== 11000) {
      throw error;
    }
  }

  if (recordedView) {
    await db
      .collection("articles")
      .updateOne({ _id: id }, { $inc: { viewCount: 1 } });
  }

  const liked = await db
    .collection<ArticleLikeDocument>("articleLikes")
    .findOne({ articleId: id, userId: viewerId });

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
        <ArticleEditor
          articleId={article._id.toString()}
          initialTitle={article.title}
          initialBody={article.body}
          canEdit={article.authorId.equals(viewerId)}
        />
        <div className="article-detail-meta">
          <span className="avatar">
            {author.displayName.charAt(0).toUpperCase()}
          </span>
          <span>
            <strong>{author.displayName}</strong>
            <small>
              @{author.username} · {formatDate(article.createdAt)}
              {article.updatedAt.getTime() > article.createdAt.getTime() &&
                ` · Updated ${formatDate(article.updatedAt)}`}
            </small>
          </span>
        </div>
        <ArticleInteractions
          articleId={article._id.toString()}
          initialViewCount={(article.viewCount ?? 0) + (recordedView ? 1 : 0)}
          initialLikeCount={article.likeCount ?? 0}
          initialLiked={Boolean(liked)}
          initialCommentCount={article.commentCount ?? 0}
        />
      </article>
    </AppShell>
  );
}
