import { useEffect, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext.jsx";

function detectIsIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function detectIsStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function InstallAppButton() {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [isStandalone, setIsStandalone] = useState(detectIsStandalone);
  const [activeTab, setActiveTab] = useState(() =>
    detectIsIos() ? "ios" : "android"
  );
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

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen]);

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
      setInstallNotice(t.installDeclined);
    }
    setDeferredPrompt(null);
  }

  const steps = activeTab === "ios" ? t.iosSteps : t.androidSteps;

  return (
    <>
      <button
        type="button"
        className="install-trigger-btn"
        onClick={() => {
          setInstallNotice("");
          setIsOpen(true);
        }}
        title={t.installAria}
        aria-label={t.installAria}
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
        <span className="install-trigger-label">{t.installBtn}</span>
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
                  {t.installTitle}
                </h2>
                <p className="install-modal-subtitle">{t.installSubtitle}</p>
              </div>
              <button
                type="button"
                className="install-close-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Close"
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
                {t.installNow}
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
                {t.iosTab}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "android"}
                className={`install-tab ${activeTab === "android" ? "active" : ""}`}
                onClick={() => setActiveTab("android")}
              >
                {t.androidTab}
              </button>
            </div>

            <ol className="install-steps">
              {steps.map((step, index) => (
                <li key={index}>
                  {step.before}
                  <strong>{step.bold}</strong>
                  {step.code && (
                    <>
                      {" "}
                      (<code>{step.code}</code>)
                    </>
                  )}
                  {step.after}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </>
  );
}

export default InstallAppButton;
