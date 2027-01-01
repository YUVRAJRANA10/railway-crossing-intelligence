import { useState } from "react";
import { signInWithGoogle, logOut } from "../services/authService.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";
import InstallAppButton from "./InstallAppButton.jsx";

function CrossSenseHeader({ user, onStartTour }) {
  const { lang, toggleLang, t } = useLanguage();
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  async function handleGoogleSignIn() {
    try {
      setAuthLoading(true);
      setAuthError("");
      await signInWithGoogle();
    } catch (error) {
      console.error("Google sign-in failed:", error);
      setAuthError(
        error.code === "auth/popup-closed-by-user"
          ? t.signInCancelled
          : t.signInFailed
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    try {
      setAuthError("");
      await logOut();
    } catch (error) {
      console.error("Sign-out failed:", error);
      setAuthError(t.signOutFailed);
    }
  }

  return (
    <header className="crosssense-header">
      <div className="brand-block">
        <img
          src="/CrossSense Nexus v2 — Favicon.png"
          alt="CrossSense"
          className="crosssense-icon"
        />

        <div className="brand-text">
          <div className="brand-title">
            CrossSense
            <span className="live-dot"></span>
          </div>

          <div className="brand-subtitle">{t.brandSubtitle}</div>
        </div>
      </div>

      <div className="header-actions">
        <div className="header-tools" data-tour="header-tools">
          <button
            type="button"
            className="lang-toggle-btn"
            onClick={toggleLang}
            aria-label={t.langToggleLabel}
            title={t.langToggleLabel}
          >
            {lang === "en" ? "हिंदी" : "EN"}
          </button>

          {onStartTour && (
            <button
              type="button"
              className="tour-help-btn"
              onClick={onStartTour}
              aria-label={t.helpTourTitle}
              title={t.helpTourTitle}
            >
              ?
            </button>
          )}

          <InstallAppButton />
        </div>

        {user ? (
          <div className="user-account">
            {user.photoURL && (
              <img src={user.photoURL} alt="" className="user-avatar" />
            )}

            <span className="user-name">
              {user.displayName || user.email || t.commuterFallback}
            </span>

            <button
              type="button"
              className="auth-button"
              onClick={handleSignOut}
            >
              {t.signOut}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="auth-button"
            onClick={handleGoogleSignIn}
            disabled={authLoading}
          >
            {authLoading ? t.signingIn : t.signIn}
          </button>
        )}
      </div>

      {authError && (
        <div className="auth-error" role="alert">
          {authError}
        </div>
      )}
    </header>
  );
}

export default CrossSenseHeader;
