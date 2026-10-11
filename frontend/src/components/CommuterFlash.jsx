import { useState } from "react";

function CommuterFlash() {
  const [isOpen, setIsOpen] = useState(false);

  const [messages, setMessages] = useState([
    {
      id: 1,
      time: "3:05 PM",
      type: "OPEN",
      text: "Gate is open right now.",
      side: "left",
    },
    {
      id: 2,
      time: "2:31 PM",
      type: "GATE DOWN",
      text: "Gates just closed.",
      side: "right",
    },
    {
      id: 3,
      time: "2:28 PM",
      type: "TRAFFIC",
      text: "Traffic moving slowly near the crossing.",
      side: "left",
    },
    {
      id: 4,
      time: "2:25 PM",
      type: "TRAIN PASSED",
      text: "Gate was opened after the train passed.",
      side: "right",
    },
  ]);

  const [message, setMessage] = useState("");

  const unreadCount = isOpen ? 0 : messages.length;

  const handleSubmit = (event) => {
    event.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage) {
      return;
    }

    const newMessage = {
      id: Date.now(),
      time: new Date().toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      }),
      type: "OBSERVATION",
      text: trimmedMessage,
      side: "right",
    };

    setMessages((current) => [
      ...current,
      newMessage,
    ]);

    setMessage("");
  };

  return (
    <>
      {/* Floating commuter flash button */}

      <button
        className="flash-fab"
        onClick={() => setIsOpen(true)}
        aria-label="Open commuter flash"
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
          onClick={() => setIsOpen(false)}
        >

          <section
            className="flash-chat"
            onClick={(event) => event.stopPropagation()}
          >

            {/* Header */}

            <header className="flash-chat-header">

              <button
                className="flash-back"
                onClick={() => setIsOpen(false)}
                aria-label="Close commuter flash"
              >
                ←
              </button>

              <div className="flash-chat-heading">

                <div className="flash-chat-title">
                  COMMUTER FLASH

                  <span className="flash-live-status">
                    <span></span>
                    LIVE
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
                TODAY
              </div>

              {messages.map((item) => (
                <article
                  className={`flash-bubble-row ${
                    item.side === "right"
                      ? "sent"
                      : "received"
                  }`}
                  key={item.id}
                >

                  <div className="flash-message-wrapper">

                    <div className="flash-anonymous">
                      Anonymous commuter
                    </div>

                    <div
                      className={`flash-bubble ${
                        item.side === "right"
                          ? "sent"
                          : "received"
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
                      {item.time}
                    </div>

                  </div>

                </article>
              ))}

            </div>


            {/* Message composer */}

            <form
              className="flash-composer"
              onSubmit={handleSubmit}
            >

              <input
                type="text"
                value={message}
                onChange={(event) =>
                  setMessage(event.target.value)
                }
                placeholder="Report what you see..."
                maxLength={140}
              />

              <button
                type="submit"
                className="flash-send"
                aria-label="Send observation"
              >
                ↑
              </button>

            </form>


            <div className="flash-chat-footer">
              Anonymous • No account required
            </div>

          </section>

        </div>
      )}
    </>
  );
}

export default CommuterFlash;