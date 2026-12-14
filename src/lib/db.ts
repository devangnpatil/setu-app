import { MongoClient, type Db } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB ?? "setu";

declare global {
  var mongoClientPromise: Promise<MongoClient> | undefined;
}

const clientPromise =
  global.mongoClientPromise ??
  (uri
    ? (global.mongoClientPromise = new MongoClient(uri).connect())
    : undefined);

let indexesPromise: Promise<void> | undefined;

async function ensureIndexes(db: Db) {
  indexesPromise ??= Promise.all([
    db.collection("users").createIndex({ username: 1 }, { unique: true }),
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("users").createIndex({ displayName: 1 }),
    db.collection("posts").createIndex({ createdAt: -1, _id: -1 }),
    db.collection("posts").createIndex({ authorId: 1, createdAt: -1 }),
    db.collection("postViews").createIndex(
      { postId: 1, userId: 1 },
      { unique: true },
    ),
    db.collection("postViews").createIndex({
      userId: 1,
      createdAt: -1,
    }),
    db.collection("likes").createIndex(
      { postId: 1, userId: 1 },
      { unique: true },
    ),
    db.collection("follows").createIndex(
      { followerId: 1, followingId: 1 },
      { unique: true },
    ),
    db.collection("follows").createIndex({ followerId: 1, createdAt: -1 }),
    db.collection("follows").createIndex({ followingId: 1, createdAt: -1 }),
    db.collection("conversations").createIndex(
      { participantKey: 1 },
      { unique: true },
    ),
    db.collection("conversations").createIndex({
      participantIds: 1,
      updatedAt: -1,
    }),
    db.collection("messages").createIndex({
      conversationId: 1,
      createdAt: -1,
      _id: -1,
    }),
    db.collection("comments").createIndex({ postId: 1, createdAt: -1 }),
    db.collection("articles").createIndex({ createdAt: -1, _id: -1 }),
    db.collection("articles").createIndex({ authorId: 1, createdAt: -1 }),
    db.collection("articleLikes").createIndex(
      { articleId: 1, userId: 1 },
      { unique: true },
    ),
    db.collection("articleViews").createIndex(
      { articleId: 1, userId: 1 },
      { unique: true },
    ),
    db.collection("articleComments").createIndex({
      articleId: 1,
      createdAt: -1,
      _id: -1,
    }),
    db.collection("notifications").createIndex({
      recipientId: 1,
      createdAt: -1,
      _id: -1,
    }),
    db.collection("notifications").createIndex({
      recipientId: 1,
      readAt: 1,
    }),
    db.collection("calls").createIndex({
      participantIds: 1,
      startedAt: -1,
    }),
    db.collection("calls").createIndex({ status: 1, startedAt: -1 }),
    db.collection("callSignals").createIndex({
      callId: 1,
      recipientId: 1,
      createdAt: 1,
    }),
    db.collection("callSignals").createIndex(
      { createdAt: 1 },
      { expireAfterSeconds: 86_400 },
    ),
    db.collection("passwordResetTokens").createIndex(
      { tokenHash: 1 },
      { unique: true },
    ),
    db.collection("passwordResetTokens").createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0 },
    ),
    db.collection("rateLimits").createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0 },
    ),
  ]).then(() => undefined);

  await indexesPromise;
}

export async function getDb() {
  if (!clientPromise) {
    throw new Error("MONGODB_URI is not configured");
  }
  const db = (await clientPromise).db(dbName);
  await ensureIndexes(db);
  return db;
}

