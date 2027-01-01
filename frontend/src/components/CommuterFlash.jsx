import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

import { getMessages, sendMessage } from "../services/crossingApi.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

const REPORT_TAGS = [
  "GATE OPEN",
  "GATE DOWN",
  "TRAFFIC",
  "TRAIN APPROACHING",
  "OTHER",
];

function formatMessageTime(dateString) {
  return new Date(dateString).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getTagTone(type) {
  if (type === "GATE OPEN") return "open";
  if (type === "GATE DOWN") return "down";
  if (type === "TRAFFIC" || type === "TRAIN APPROACHING") return "warn";
  return "";
}

function ChatBubbleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4H6.5A2.5 2.5 0 0 1 4 13.5v-8Z"
        fill="currentColor"
      />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m3.5 11.5 17-7.5-7.5 17-2.2-6.8-7.3-2.7Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CommuterFlash({ crossingId, crossingName, gateNumber, user }) {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [selectedTag, setSelectedTag] = useState("GATE OPEN");
  const [lastReadMessageTime, setLastReadMessageTime] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [chatConnection, setChatConnection] = useState("connecting");

  const messagesEndRef = useRef(null);

  const unreadCount = isOpen
    ? 0
    : messages.filter(
        (item) =>
          lastReadMessageTime === null ||
          new Date(item.createdAt).getTime() > Number(lastReadMessageTime)
      ).length;

  useEffect(() => {
    if (!isOpen || !crossingId) return;

    let cancelled = false;

    async function loadMessages() {
      setLoading(true);
      setError("");

      try {
        const response = await getMessages(crossingId);

        if (!cancelled) {
          setMessages(response.messages || []);
          if (response.messages?.length > 0) {
            setLastReadMessageTime(
              Math.max(
                ...response.messages.map((item) =>
                  new Date(item.createdAt).getTime()
                )
              )
            );
          }
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadMessages();

    const socket = io(import.meta.env.VITE_API_URL || "http://localhost:5000", {
      transports: ["websocket", "polling"],
    });
    socket.on("connect", () => {
      socket.emit("crossing:join", crossingId, (result) => {
        setChatConnection(result?.success ? "live" : "offline");
      });
    });
    socket.on("disconnect", () => setChatConnection("connecting"));
    socket.on("connect_error", () => setChatConnection("offline"));
    socket.on("chat:message", (incoming) => {
      setMessages((current) =>
        current.some((item) => String(item.id) === String(incoming.id))
          ? current
          : [
              ...current,
              {
                ...incoming,
                isOwn: Boolean(user && incoming.reporterId === user.uid),
              },
            ]
      );
    });

    return () => {
      cancelled = true;
      socket.disconnect();
    };
  }, [isOpen, crossingId, user?.uid]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event) => {
      if (event.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }
  }, [messages, isOpen]);

  async function handleSubmit(event) {
    event.preventDefault();

    if (!user) {
      setError(t.signInToChat);
      return;
    }

    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      setError(t.emptyChatError);
      return;
    }
    if (trimmedMessage.length > 140) {
      setError(t.maxChatError);
      return;
    }
    if (sending) return;

    setSending(true);
    setError("");

    try {
      const response = await sendMessage(crossingId, {
        type: selectedTag,
        text: trimmedMessage,
      });

      setMessages((current) =>
        current.some((item) => String(item.id) === String(response.message.id))
          ? current.map((item) =>
              String(item.id) === String(response.message.id)
                ? response.message
                : item
            )
          : [...current, response.message]
      );
      setMessage("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  function handleClose() {
    setIsOpen(false);
    if (messages.length > 0) {
      setLastReadMessageTime(
        Math.max(
          ...messages.map((item) => new Date(item.createdAt).getTime())
        )
      );
    }
  }

  return (
    <>
      <button
        type="button"
        className="flash-fab"
        data-tour="flash-fab"
        onClick={() => setIsOpen(true)}
        aria-label={`${t.flashTitle}${unreadCount > 0 ? ` (${unreadCount})` : ""}`}
      >
        <span className="flash-fab-icon">
          <ChatBubbleIcon />
        </span>
        <span>{t.flashFabLabel}</span>
        {unreadCount > 0 && (
          <span className="flash-badge">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="flash-overlay" onClick={handleClose}>
          <section
            className="flash-chat"
            role="dialog"
            aria-modal="true"
            aria-label={t.flashTitle}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flash-sheet-handle" aria-hidden="true" />

            <header className="flash-chat-header">
              <div style={{ minWidth: 0 }}>
                <div className="flash-chat-title-row">
                  <h2 className="flash-chat-title">{t.flashTitle}</h2>
                  <span
                    className={`flash-live-pill ${
                      chatConnection === "live" ? "" : "offline"
                    }`}
                  >
                    <span />
                    {chatConnection === "live"
                      ? t.flashLive
                      : chatConnection === "offline"
                      ? t.flashReconnecting
                      : t.flashConnecting}
                  </span>
                </div>
                <div className="flash-chat-location">
                  {crossingName}
                  {gateNumber ? ` • ${t.gateWord} ${gateNumber}` : ""}
                </div>
              </div>

              <button
                type="button"
                className="modal-close-btn"
                onClick={handleClose}
                aria-label="Close"
              >
                ×
              </button>
            </header>

            <div className="flash-chat-messages">
              <div className="flash-day-label">{t.flashFooter}</div>

              {loading && (
                <div className="flash-day-label">{t.loadingMessages}</div>
              )}

              {!loading && messages.length === 0 && !error && (
                <div className="flash-day-label">{t.noMessages}</div>
              )}

              {messages.map((item) => (
                <article
                  className={`flash-msg-card ${item.isOwn ? "own" : ""}`}
                  key={item.id}
                >
                  <div className="flash-msg-top">
                    <div className="flash-msg-meta">
                      <span
                        className={`flash-tag-badge ${getTagTone(item.type)}`}
                      >
                        {t.tags[item.type] || item.type}
                      </span>
                      <span className="flash-author">
                        {item.isOwn ? t.youAnonymous : t.anonymousCommuter}
                      </span>
                    </div>
                    <span className="flash-time">
                      {formatMessageTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="flash-text">{item.text}</p>
                </article>
              ))}

              <div ref={messagesEndRef} />
            </div>

            {user ? (
              <form className="flash-composer" onSubmit={handleSubmit}>
                <div
                  className="flash-tag-chips"
                  role="group"
                  aria-label={t.observationType}
                >
                  {REPORT_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={`flash-tag-chip ${
                        selectedTag === tag ? "active" : ""
                      }`}
                      onClick={() => setSelectedTag(tag)}
                    >
                      {t.tags[tag] || tag}
                    </button>
                  ))}
                </div>

                <div className="flash-input-row">
                  <div className="flash-input-wrap">
                    <input
                      type="text"
                      value={message}
                      onChange={(event) => {
                        setMessage(event.target.value);
                        setError("");
                      }}
                      placeholder={t.reportPlaceholder}
                      maxLength={140}
                      aria-label={t.observationType}
                    />
                    <span className="flash-char-count">
                      {message.length}/140
                    </span>
                  </div>

                  <button
                    type="submit"
                    className="flash-send-btn"
                    aria-label="Send observation"
                    disabled={sending || loading}
                  >
                    <SendIcon />
                  </button>
                </div>

                {error && (
                  <div className="flash-error" role="alert">
                    {error}
                  </div>
                )}
              </form>
            ) : (
              <div className="flash-composer">
                <div className="flash-day-label" style={{ width: "100%" }}>
                  {t.signInToChat}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}

export default CommuterFlash;
