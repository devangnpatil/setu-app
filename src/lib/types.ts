import type { ObjectId } from "mongodb";

export type UserDocument = {
  _id: ObjectId;
  email: string;
  username: string;
  displayName: string;
  bio?: string;
  location?: string;
  website?: string;
  workExperience?: string;
  birthdate?: string;
  passwordHash?: string;
  googleId?: string;
  image?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type PostDocument = {
  _id: ObjectId;
  authorId: ObjectId;
  text: string;
  mediaUrl?: string;
  likeCount: number;
  commentCount: number;
  createdAt: Date;
};

export type CommentDocument = {
  _id: ObjectId;
  postId: ObjectId;
  authorId: ObjectId;
  text: string;
  createdAt: Date;
};

export type PublicUser = {
  id: string;
  username: string;
  displayName: string;
  bio?: string;
  location?: string;
  website?: string;
  workExperience?: string;
  birthdate?: string;
  joinedAt?: string;
  isFollowing?: boolean;
};

export type PostView = {
  id: string;
  text: string;
  mediaUrl?: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  viewCount: number;
  likedByViewer: boolean;
  author: PublicUser;
};

export type PostViewRecord = {
  _id: ObjectId;
  postId: ObjectId;
  userId: ObjectId;
  createdAt: Date;
};

export type ArticleDocument = {
  _id: ObjectId;
  authorId: ObjectId;
  title: string;
  body: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type ArticleView = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  likedByViewer: boolean;
  author: PublicUser;
};

export type ArticleCommentDocument = {
  _id: ObjectId;
  articleId: ObjectId;
  authorId: ObjectId;
  text: string;
  createdAt: Date;
};

export type ArticleLikeDocument = {
  _id: ObjectId;
  articleId: ObjectId;
  userId: ObjectId;
  createdAt: Date;
};

export type ArticleViewRecord = {
  _id: ObjectId;
  articleId: ObjectId;
  userId: ObjectId;
  createdAt: Date;
};

export type CommentView = {
  id: string;
  text: string;
  createdAt: string;
  author: PublicUser;
};

export type ProfileReplyView = {
  id: string;
  text: string;
  createdAt: string;
  author: PublicUser;
  post: PostView;
};

export type ConversationDocument = {
  _id: ObjectId;
  participantKey: string;
  participantIds: ObjectId[];
  updatedAt: Date;
  lastMessageText?: string;
  lastMessageAt?: Date;
};

export type MessageDocument = {
  _id: ObjectId;
  conversationId: ObjectId;
  senderId: ObjectId;
  text: string;
  createdAt: Date;
  readBy: ObjectId[];
};

export type ConversationView = {
  id: string;
  participant: PublicUser;
  updatedAt: string;
  lastMessageText?: string;
  lastMessageAt?: string;
};

export type MessageView = {
  id: string;
  text: string;
  createdAt: string;
  senderId: string;
};

export type NotificationType = "follow" | "like" | "comment";

export type NotificationDocument = {
  _id: ObjectId;
  recipientId: ObjectId;
  actorId: ObjectId;
  type: NotificationType;
  postId?: ObjectId;
  createdAt: Date;
  readAt?: Date;
};

export type NotificationView = {
  id: string;
  type: NotificationType;
  actor: PublicUser;
  postId?: string;
  createdAt: string;
  read: boolean;
};

export type HistoryKind =
  | "post"
  | "conversation"
  | "like"
  | "comment"
  | "follow";

export type HistoryView = {
  id: string;
  kind: HistoryKind;
  title: string;
  description: string;
  href: string;
  createdAt: string;
};

export type CallStatus = "ringing" | "active" | "ended";
export type CallType = "voice" | "video";

export type CallDocument = {
  _id: ObjectId;
  participantIds: ObjectId[];
  callerId: ObjectId;
  recipientId: ObjectId;
  type: CallType;
  status: CallStatus;
  startedAt: Date;
  endedAt?: Date;
  durationSeconds?: number;
};

export type CallView = {
  id: string;
  callerId: string;
  recipientId: string;
  participant: PublicUser;
  type: CallType;
  status: CallStatus;
  startedAt: string;
  endedAt?: string;
  durationSeconds?: number;
};

export type CallSignalDocument = {
  _id: ObjectId;
  callId: ObjectId;
  senderId: ObjectId;
  recipientId: ObjectId;
  type: "offer" | "answer" | "candidate";
  payload: unknown;
  createdAt: Date;
};

