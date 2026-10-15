import { useEffect, useRef, useState } from "react";

const REPORT_TAGS = [
  "GATE OPEN",
  "GATE DOWN",
  "TRAFFIC",
  "TRAIN APPROACHING",
  "OTHER",
];

const INITIAL_MESSAGES = [
  {
    id: 1,
    type: "GATE OPEN",
    text: "Gate is open right now.",
    createdAt: "2026-10-12T15:05:00",
    author: "Anonymous commuter",
    isOwn: false,
  },
  {
    id: 2,
    type: "GATE DOWN",
    text: "Gates just closed.",
    createdAt: "2026-10-12T14:31:00",
    author: "Anonymous commuter",
    isOwn: false,
  },
  {
    id: 3,
    type: "TRAFFIC",
    text: "Traffic moving slowly near the crossing.",
    createdAt: "2026-10-12T14:28:00",
    author: "Anonymous commuter",
    isOwn: false,
  },
  {
    id: 4,
    type: "TRAIN APPROACHING",
    text: "Gate was opened after the train passed.",
    createdAt: "2026-10-12T14:25:00",
    author: "Anonymous commuter",
    isOwn: false,
  },
];

function formatMessageTime(dateString) {
  return new Date(dateString).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function CommuterFlash() {
  const [isOpen, setIsOpen] = useState(false);

  const [messages, setMessages] = useState(INITIAL_MESSAGES);

  const [message, setMessage] = useState("");

  const [selectedTag, setSelectedTag] = useState("GATE OPEN");

  const [lastReadMessageId, setLastReadMessageId] = useState(null);

  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);

  const unreadCount = isOpen
    ? 0
    : messages.filter(
        (item) =>
          lastReadMessageId === null ||
          item.id > lastReadMessageId
      ).length;

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setLastReadMessageId(
      messages.length > 0
        ? Math.max(...messages.map((item) => item.id))
        : lastReadMessageId
    );
  }, [isOpen, messages, lastReadMessageId]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }
  }, [messages, isOpen]);

  const handleSubmit = (event) => {
    event.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage) {
      setError("Write a short observation before sending.");
      return;
    }

    if (trimmedMessage.length > 140) {
      setError("Your observation must be 140 characters or fewer.");
      return;
    }

    const newMessage = {
      id: Date.now(),
      type: selectedTag,
      text: trimmedMessage,
      createdAt: new Date().toISOString(),
      author: "You · Anonymous",
      isOwn: true,
    };

    setMessages((current) => [...current, newMessage]);

    setMessage("");
    setError("");
  };

  const handleOpen = () => {
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    setLastReadMessageId(
      messages.length > 0
        ? Math.max(...messages.map((item) => item.id))
        : lastReadMessageId
    );
  };

  return (
    <>
      {/* Floating commuter flash button */}
      <button
        className="flash-fab"
        onClick={handleOpen}
        aria-label={`Open commuter flash. ${unreadCount} unread messages`}
      >
        <span className="flash-fab-icon">💬</span>

        {unreadCount > 0 && (
          <span className="flash-badge">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Chat overlay */}
      {isOpen && (
        <div
          className="flash-overlay"
          onClick={handleClose}
        >
          <section
            className="flash-chat"
            role="dialog"
            aria-modal="true"
            aria-label="Commuter Flash"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Header */}
            <header className="flash-chat-header">
              <button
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
                    DEMO
                  </span>
                </div>

                <div className="flash-chat-location">
                  LALRU • GATE 110 SPL
                </div>
              </div>
            </header>

            {/* Conversation */}
            <div className="flash-chat-messages">
              <div className="flash-day-label">
                RECENT OBSERVATIONS
              </div>

              {messages.map((item) => (
                <article
                  className={`flash-bubble-row ${
                    item.isOwn ? "sent" : "received"
                  }`}
                  key={item.id}
                >
                  <div className="flash-message-wrapper">
                    <div className="flash-anonymous">
                      {item.author}
                    </div>

                    <div
                      className={`flash-bubble ${
                        item.isOwn ? "sent" : "received"
                      }`}
                    >
                      <span className="flash-type">
                        {item.type}
                      </span>

                      <span className="flash-text">
                        {item.text}
                      </span>
                    </div>

                    <div className="flash-time">
                      {formatMessageTime(item.createdAt)}
                    </div>
                  </div>
                </article>
              ))}

              <div ref={messagesEndRef} />
            </div>

            {/* Message composer */}
            <form
              className="flash-composer"
              onSubmit={handleSubmit}
            >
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
                  <span>
                    {message.length}/140 characters
                  </span>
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
              >
                ↑
              </button>
            </form>

            <div className="flash-chat-footer">
              Anonymous • Demo mode • Reports are not shared yet
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export default CommuterFlash;