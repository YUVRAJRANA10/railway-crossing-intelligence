import { useLanguage } from "../i18n/LanguageContext.jsx";
import PhatakLiveLogo from "./PhatakLiveLogo.jsx";

const GITHUB_URL = "https://github.com/YUVRAJRANA10";
const CONTACT_EMAIL = "yuvraj.r0810@gmail.com";

function GitHubIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.64-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02A9.56 9.56 0 0 1 12 6.8c.85 0 1.7.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.9" />
      <path d="m4 7 8 6 8-6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function AppFooter({ onStartTour, onChangeCrossing }) {
  const { lang, toggleLang, t } = useLanguage();

  const requestMailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    "PhatakLive — Feedback / Request a Gate"
  )}&body=${encodeURIComponent(
    "Hi,\n\nI'd like to share feedback or request a missing railway crossing / gate:\n\n- City / Area:\n- Nearest Station:\n- Road / Gate Name:\n- Google Maps Link (if available):\n- Details:\n"
  )}`;

  return (
    <footer className="site-footer">
      <div className="container-max site-footer-inner">
        <div className="footer-top-row">
          <div className="footer-brand-stack">
            <div className="footer-brand-line">
              <PhatakLiveLogo size={26} variant="dark" />
              <span className="footer-brand-name">PhatakLive</span>
            </div>
            <p className="footer-tagline">{t.footerTagline}</p>
          </div>

          <nav className="footer-nav-links" aria-label="Footer navigation">
            {onChangeCrossing && (
              <button
                type="button"
                className="footer-text-link"
                onClick={onChangeCrossing}
              >
                {t.footerSwitchCrossing}
              </button>
            )}
            {onStartTour && (
              <button
                type="button"
                className="footer-text-link"
                onClick={onStartTour}
              >
                {t.footerQuickTour}
              </button>
            )}
            <button
              type="button"
              className="footer-text-link"
              onClick={toggleLang}
            >
              {lang === "en" ? "हिंदी" : "English"}
            </button>
          </nav>
        </div>

        <div className="footer-divider" />

        <div className="footer-bottom-row">
          <p className="footer-legal">
            © 2027 PhatakLive <span>•</span> {t.footerEstimatesNote}
          </p>

          <div className="footer-actions">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-pill ghost"
            >
              <GitHubIcon />
              <span>GitHub</span>
            </a>

            <a href={requestMailto} className="footer-pill accent">
              <MailIcon />
              <span>{t.footerRequestGate}</span>
            </a>

            <a href={requestMailto} className="footer-email-text">
              {CONTACT_EMAIL}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default AppFooter;
