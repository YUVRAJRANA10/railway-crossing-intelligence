import { useEffect, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext.jsx";
import PhatakLiveLogo from "./PhatakLiveLogo.jsx";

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
        className="nav-icon-btn muted"
        onClick={() => {
          setInstallNotice("");
          setIsOpen(true);
        }}
        title={t.installAria}
        aria-label={t.installAria}
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="6" y="2.5" width="12" height="19" rx="2.5" stroke="currentColor" strokeWidth="1.9" />
          <path d="M12 8v6.5m0 0-2.5-2.5M12 14.5l2.5-2.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="nav-btn-label">{t.installBtn}</span>
      </button>

      {isOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-header-main">
                <div className="train-brand-mark" style={{ width: 36, height: 36 }}>
                  <PhatakLiveLogo size={22} variant="auto" />
                </div>
                <div>
                  <h2 id="install-modal-title" className="modal-title">
                    {t.installTitle}
                  </h2>
                  <p className="modal-subtitle">{t.installSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="modal-body">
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

              <ol className="install-steps-list">
                {steps.map((step, index) => (
                  <li className="install-step-item" key={index}>
                    <span className="install-step-num">{index + 1}</span>
                    <span>
                      {step.before}
                      <strong>{step.bold}</strong>
                      {step.code && (
                        <>
                          {" "}
                          (<code>{step.code}</code>)
                        </>
                      )}
                      {step.after}
                    </span>
                  </li>
                ))}
              </ol>

              {deferredPrompt && (
                <button
                  type="button"
                  className="primary-cta-btn"
                  style={{ width: "100%" }}
                  onClick={handleOneTapInstall}
                >
                  {t.installNow}
                </button>
              )}

              {installNotice && (
                <p className="install-notice">{installNotice}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default InstallAppButton;
