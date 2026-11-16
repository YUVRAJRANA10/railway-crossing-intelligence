import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

import {
  getMessages,
  sendMessage,
} from "../services/crossingApi.js";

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

function CommuterFlash({
  crossingId,
  crossingName,
  gateNumber,
  user,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [selectedTag, setSelectedTag] = useState("GATE OPEN");
  const [lastReadMessageId, setLastReadMessageId] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [chatConnection, setChatConnection] = useState("connecting");

  const messagesEndRef = useRef(null);

  const unreadCount = isOpen
    ? 0
    : messages.filter(
        (item) =>
          lastReadMessageId === null ||
          new Date(item.createdAt).getTime() >
            Number(lastReadMessageId)
      ).length;

  // Load public messages when the chat opens or crossing changes.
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
            setLastReadMessageId(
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
      setMessages((current) => current.some((item) => String(item.id) === String(incoming.id))
        ? current
        : [...current, { ...incoming, isOwn: Boolean(user && incoming.reporterId === user.uid) }]);
    });

    return () => {
      cancelled = true;
      socket.disconnect();
    };
  }, [isOpen, crossingId, user?.uid]);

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
      setError("Sign in with Google to send a message.");
      return;
    }

    const trimmedMessage = message.trim();

    if (!trimmedMessage) {
      setError("Write a short observation before sending.");
      return;
    }

    if (trimmedMessage.length > 140) {
      setError("Your observation must be 140 characters or fewer.");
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

      setMessages((current) => current.some((item) => String(item.id) === String(response.message.id))
        ? current.map((item) => String(item.id) === String(response.message.id) ? response.message : item)
        : [...current, response.message]);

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
      setLastReadMessageId(
        Math.max(
          ...messages.map((item) =>
            new Date(item.createdAt).getTime()
          )
        )
      );
    }
  }

  return (
    <>
      <button
        type="button"
        className="flash-fab"
        onClick={() => setIsOpen(true)}
        aria-label={`Open commuter flash. ${unreadCount} unread messages`}
      >
        <span className="flash-fab-icon">💬</span>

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
            aria-label="Commuter Flash"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flash-chat-header">
              <button
                type="button"
                className="flash-back"
                onClick={handleClose}
                aria-label="Close commuter flash"
              >
                ←
              </button>

              <div className="flash-chat-heading">
                <div className="flash-chat-title">
                  COMMUTER FLASH

                  <span className="flash-live-status">
                    <span></span>
                    {chatConnection === "live" ? "LIVE" : chatConnection === "offline" ? "RECONNECTING" : "CONNECTING"}
                  </span>
                </div>

                <div className="flash-chat-location">
                  {crossingName?.toUpperCase()} • GATE {gateNumber}
                </div>
              </div>
            </header>

            <div className="flash-chat-messages">
              <div className="flash-day-label">
                RECENT OBSERVATIONS
              </div>

              {loading && (
                <div className="flash-day-label">
                  Loading messages...
                </div>
              )}

              {!loading && messages.length === 0 && !error && (
                <div className="flash-day-label">
                  No observations yet. Be the first to share one.
                </div>
              )}

              {messages.map((item) => (
                <article
                  className={`flash-bubble-row ${
                    item.isOwn ? "sent" : "received"
                  }`}
                  key={item.id}
                >
                  <div className="flash-message-wrapper">
                    <div className="flash-anonymous">
                      {item.isOwn
                        ? "You · Anonymous"
                        : "Anonymous commuter"}
                    </div>

                    <div
                      className={`flash-bubble ${
                        item.isOwn ? "sent" : "received"
                      }`}
                    >
                      <span className="flash-type">{item.type}</span>
                      <span className="flash-text">{item.text}</span>
                    </div>

                    <div className="flash-time">
                      {formatMessageTime(item.createdAt)}
                    </div>
                  </div>
                </article>
              ))}

              <div ref={messagesEndRef} />
            </div>

            {user ? (
              <form className="flash-composer" onSubmit={handleSubmit}>
                <div className="flash-composer-content">
                  <label
                    className="flash-tag-label"
                    htmlFor="flash-report-tag"
                  >
                    OBSERVATION TYPE
                  </label>

                  <select
                    id="flash-report-tag"
                    className="flash-tag-select"
                    value={selectedTag}
                    onChange={(event) =>
                      setSelectedTag(event.target.value)
                    }
                  >
                    {REPORT_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={message}
                    onChange={(event) => {
                      setMessage(event.target.value);
                      setError("");
                    }}
                    placeholder="Report what you see..."
                    maxLength={140}
                    aria-label="Your observation"
                  />

                  <div className="flash-input-meta">
                    <span>{message.length}/140 characters</span>
                  </div>

                  {error && (
                    <div className="flash-error" role="alert">
                      {error}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="flash-send"
                  aria-label="Send observation"
                  disabled={sending || loading}
                >
                  {sending ? "…" : "↑"}
                </button>
              </form>
            ) : (
              <div className="flash-composer">
                <div className="flash-composer-content">
                  <div className="flash-day-label">
                    Sign in with Google to send an observation.
                  </div>
                </div>
              </div>
            )}

            {user && error && (
              <div className="flash-error" role="alert">
                {error}
              </div>
            )}

            <div className="flash-chat-footer">
              Anonymous • Messages saved for this crossing
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export default CommuterFlash;
