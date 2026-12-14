"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import type {
  ConversationView,
  MessageView,
  PublicUser,
} from "@/lib/types";
import { i18n } from "@/lib/i18n";

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function ChatView({ initialUsername }: { initialUsername?: string }) {
  const { data: session } = useSession();
  const [conversations, setConversations] = useState<ConversationView[]>([]);
  const [selected, setSelected] = useState<ConversationView | null>(null);
  const [messages, setMessages] = useState<MessageView[]>([]);
  const [messageCursor, setMessageCursor] = useState<string | null>(null);
  const [conversationCursor, setConversationCursor] = useState<string | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PublicUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const loadConversations = useCallback(async (cursor?: string) => {
    const params = cursor ? `?cursor=${cursor}` : "";
    const response = await fetch(`/api/conversations${params}`);
    if (!response.ok) {
      setError(i18n.chat.loadConversationsError);
      setLoadingConversations(false);
      return;
    }
    const data = await response.json();
    setConversations((current) =>
      cursor ? [...current, ...data.items] : data.items,
    );
    setConversationCursor(data.nextCursor);
    setLoadingConversations(false);
  }, []);

  const loadMessages = useCallback(
    async (conversationId: string, cursor?: string, poll = false) => {
      if (!poll) setLoadingMessages(true);
      const params = cursor ? `?cursor=${cursor}` : "";
      const response = await fetch(
        `/api/conversations/${conversationId}/messages${params}`,
      );
      if (!poll) setLoadingMessages(false);
      if (!response.ok) {
        setError(i18n.chat.loadMessagesError);
        return;
      }
      const data = await response.json();
      const nextItems = [...data.items].reverse() as MessageView[];

      if (cursor) {
        setMessages((current) => [...nextItems, ...current]);
      } else if (poll) {
        setMessages((current) => {
          const merged = new Map(
            [...current, ...nextItems].map((item) => [item.id, item]),
          );
          return [...merged.values()].sort(
            (a, b) =>
              new Date(a.createdAt).getTime() -
              new Date(b.createdAt).getTime(),
          );
        });
      } else {
        setMessages(nextItems);
      }
      setMessageCursor(data.nextCursor);
    },
    [],
  );

  const startConversation = useCallback(
    async (username: string) => {
      setError("");
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(
          data?.error ?? i18n.chat.startConversationError,
        );
        return;
      }

      const conversation = data.conversation as ConversationView;
      setConversations((current) => [
        conversation,
        ...current.filter((item) => item.id !== conversation.id),
      ]);
      setSelected(conversation);
      setMessages([]);
      setMessageCursor(null);
      setSearchQuery("");
      await loadMessages(conversation.id);
    },
    [loadMessages],
  );

  const searchPeople = useCallback(
    async (query: string) => {
      setSearching(true);
      setError("");
      const params = new URLSearchParams({ q: query });
      const response = await fetch(`/api/users/search?${params}`);
      setSearching(false);
      if (!response.ok) {
        setError(i18n.chat.searchError);
        setSearchResults([]);
        return;
      }

      const data = await response.json();
      const currentUserId = session?.user?.id;
      setSearchResults(
        (data.items as PublicUser[]).filter(
          (user) => user.id !== currentUserId,
        ),
      );
      setSearched(true);
    },
    [session?.user?.id],
  );

  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) {
      const timeout = setTimeout(() => {
        setSearchResults([]);
        setSearched(false);
      }, 0);
      return () => clearTimeout(timeout);
    }

    const timeout = setTimeout(() => void searchPeople(query), 300);
    return () => clearTimeout(timeout);
  }, [searchPeople, searchQuery]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (initialUsername) {
        startConversation(initialUsername);
      } else {
        loadConversations();
      }
    }, 0);
    return () => clearTimeout(timeout);
  }, [initialUsername, loadConversations, startConversation]);

  useEffect(() => {
    if (!selected) return;
    const interval = setInterval(
      () => loadMessages(selected.id, undefined, true),
      5_000,
    );
    return () => clearInterval(interval);
  }, [loadMessages, selected]);

  async function selectConversation(conversation: ConversationView) {
    setSelected(conversation);
    setMessages([]);
    setMessageCursor(null);
    setError("");
    await loadMessages(conversation.id);
  }

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !messageText.trim()) return;
    setSending(true);
    setError("");
    const response = await fetch(
      `/api/conversations/${selected.id}/messages`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: messageText }),
      },
    );
    const data = await response.json().catch(() => null);
    setSending(false);
    if (!response.ok) {
      setError(data?.error ?? i18n.chat.sendMessageError);
      return;
    }

    const item = data.item as MessageView;
    setMessages((current) => [...current, item]);
    setMessageText("");
    setConversations((current) =>
      current
        .map((conversation) =>
          conversation.id === selected.id
            ? {
                ...conversation,
                lastMessageText: item.text,
                lastMessageAt: item.createdAt,
                updatedAt: item.createdAt,
              }
            : conversation,
        )
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() -
            new Date(a.updatedAt).getTime(),
        ),
    );
  }

  return (
    <div className="chat-page">
      <aside className="chat-sidebar">
        <div className="chat-sidebar-heading">
          <div>
            <p className="eyebrow">{i18n.chat.directMessages}</p>
            <h1>Chat</h1>
          </div>
        </div>
        <div className="chat-new-search">
          <label className="sr-only" htmlFor="chat-user-search">
            Search people to message
          </label>
          <input
            id="chat-user-search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={i18n.chat.searchPlaceholder}
            maxLength={50}
            autoComplete="off"
          />
          {searching && (
            <p className="muted chat-search-status" role="status">
              {i18n.chat.searching}
            </p>
          )}
          {!searching && searched && searchResults.length === 0 && (
            <p className="muted chat-search-status">
              {i18n.chat.noPeopleFound}
            </p>
          )}
          {searchResults.length > 0 && (
            <div className="chat-search-results">
              {searchResults.map((user) => (
                <button
                  type="button"
                  className="chat-search-result"
                  key={user.id}
                  onClick={() => void startConversation(user.username)}
                >
                  <span className="avatar" aria-hidden="true">
                    {user.displayName.charAt(0).toUpperCase()}
                  </span>
                  <span>
                    <strong>{user.displayName}</strong>
                    <small className="muted">@{user.username}</small>
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {loadingConversations ? (
          <div className="loading-state">
            {i18n.chat.loadingConversations}
          </div>
        ) : conversations.length === 0 ? (
          <div className="empty-state chat-empty-list">
            <h2>{i18n.chat.noConversations}</h2>
            <p>{i18n.chat.noConversationsDescription}</p>
          </div>
        ) : (
          <div className="conversation-list">
            {conversations.map((conversation) => (
              <button
                className={
                  selected?.id === conversation.id
                    ? "conversation-card active"
                    : "conversation-card"
                }
                type="button"
                key={conversation.id}
                onClick={() => selectConversation(conversation)}
              >
                <div className="avatar" aria-hidden="true">
                  {conversation.participant.displayName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <strong>{conversation.participant.displayName}</strong>
                  <span className="muted">
                    @{conversation.participant.username}
                  </span>
                  <p>
                    {conversation.lastMessageText ||
                      i18n.chat.startConversation}
                  </p>
                </div>
              </button>
            ))}
            {conversationCursor && (
              <button
                className="button button-ghost"
                type="button"
                onClick={() => loadConversations(conversationCursor)}
              >
                {i18n.common.loadMore}
              </button>
            )}
          </div>
        )}
      </aside>

      <section className="chat-thread" aria-label={i18n.chat.conversationAria}>
        {error && (
          <div className="notice notice-error chat-error" role="alert">
            {error}
          </div>
        )}
        {!selected ? (
          <div className="chat-placeholder">
            <div className="section-icon" aria-hidden="true">
              <span>✦</span>
            </div>
            <h2>{i18n.chat.selectConversation}</h2>
            <p className="muted">
              {i18n.chat.selectConversationDescription}
            </p>
          </div>
        ) : (
          <>
            <header className="chat-header">
              <Link
                href={`/profile/${selected.participant.username}`}
                className="chat-person"
              >
                <div className="avatar" aria-hidden="true">
                  {selected.participant.displayName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <strong>{selected.participant.displayName}</strong>
                  <span className="muted">@{selected.participant.username}</span>
                </div>
              </Link>
            </header>
            <div className="chat-messages" aria-live="polite">
              {loadingMessages && messages.length === 0 ? (
                <div className="loading-state">
                  {i18n.chat.loadingMessages}
                </div>
              ) : messages.length === 0 ? (
                <div className="empty-state">
                  <h2>{i18n.chat.sayHello}</h2>
                  <p>{i18n.chat.sayHelloDescription}</p>
                </div>
              ) : (
                <>
                  {messageCursor && (
                    <button
                      className="button button-ghost load-more"
                      type="button"
                      onClick={() =>
                        loadMessages(selected.id, messageCursor)
                      }
                    >
                      {i18n.chat.loadEarlier}
                    </button>
                  )}
                  {messages.map((message) => {
                    const mine = message.senderId === session?.user?.id;
                    return (
                      <div
                        className={mine ? "chat-message mine" : "chat-message"}
                        key={message.id}
                      >
                        <p>{message.text}</p>
                        <time dateTime={message.createdAt}>
                          {formatTime(message.createdAt)}
                        </time>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
            <form className="chat-composer" onSubmit={sendMessage}>
              <label className="sr-only" htmlFor="message-text">
                Message
              </label>
              <textarea
                id="message-text"
                value={messageText}
                onChange={(event) => setMessageText(event.target.value)}
                maxLength={1000}
                rows={2}
                placeholder={i18n.chat.messagePlaceholder}
                required
              />
              <button
                className="button button-primary"
                disabled={!messageText.trim() || sending}
              >
                {sending ? i18n.common.sending : i18n.common.send}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
