import { useEffect, useState } from "react";

function detectIsIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function detectIsStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function InstallAppButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [isStandalone, setIsStandalone] = useState(detectIsStandalone);
  const [activeTab, setActiveTab] = useState(() => (detectIsIos() ? "ios" : "android"));
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installNotice, setInstallNotice] = useState("");

  useEffect(() => {
    const mq = window.matchMedia?.("(display-mode: standalone)");
    const updateStandalone = () => setIsStandalone(detectIsStandalone());
    mq?.addEventListener?.("change", updateStandalone);

    const handleBeforeInstall = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };

    const handleInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
      setIsOpen(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      mq?.removeEventListener?.("change", updateStandalone);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  // Close modal on Escape key.
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen]);

  // Hide the install button completely once running as an installed app.
  if (isStandalone) {
    return null;
  }

  async function handleOneTapInstall() {
    if (!deferredPrompt) return;
    setInstallNotice("");
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice?.outcome === "accepted") {
      setIsOpen(false);
    } else {
      setInstallNotice("You can install anytime from the steps below.");
    }
    setDeferredPrompt(null);
  }

  return (
    <>
      <button
        type="button"
        className="install-trigger-btn"
        onClick={() => {
          setInstallNotice("");
          setIsOpen(true);
        }}
        title="Add CrossSense to Home Screen"
        aria-label="Add CrossSense to Home Screen"
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 3v12m0 0-4-4m4 4 4-4M5 17v1a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-1"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="install-trigger-label">Install</span>
      </button>

      {isOpen && (
        <div
          className="install-modal-backdrop"
          role="presentation"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="install-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="install-modal-header">
              <div>
                <h2 id="install-modal-title" className="install-modal-title">
                  Add CrossSense to Home Screen
                </h2>
                <p className="install-modal-subtitle">
                  Open Gate 110 in one tap — full-screen like an app.
                </p>
              </div>
              <button
                type="button"
                className="install-close-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Close install guide"
              >
                ×
              </button>
            </div>

            {deferredPrompt && (
              <button
                type="button"
                className="install-primary-btn"
                onClick={handleOneTapInstall}
              >
                Install CrossSense Now
              </button>
            )}

            {installNotice && (
              <p className="install-notice">{installNotice}</p>
            )}

            <div className="install-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "ios"}
                className={`install-tab ${activeTab === "ios" ? "active" : ""}`}
                onClick={() => setActiveTab("ios")}
              >
                iPhone (Safari)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "android"}
                className={`install-tab ${activeTab === "android" ? "active" : ""}`}
                onClick={() => setActiveTab("android")}
              >
                Android (Chrome)
              </button>
            </div>

            {activeTab === "ios" ? (
              <ol className="install-steps">
                <li>
                  Open this link in <strong>Safari</strong> <em>(not WhatsApp or Chrome)</em>.
                </li>
                <li>
                  Tap the <strong>Share</strong> button (<code>□↑</code>) at the bottom
                  (or inside <code>⋯</code> on newer iOS).
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Keep <strong>Open as Web App</strong> ON and tap <strong>Add</strong>.
                </li>
              </ol>
            ) : (
              <ol className="install-steps">
                <li>
                  Open this link in <strong>Chrome</strong> (or tap the button above if shown).
                </li>
                <li>
                  Tap the menu icon (<strong><code>⋮</code></strong>) at the top right.
                </li>
                <li>
                  Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </li>
                <li>
                  Confirm <strong>Install</strong> — CrossSense appears on your Home Screen.
                </li>
              </ol>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default InstallAppButton;
