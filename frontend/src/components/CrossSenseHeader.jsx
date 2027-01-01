import { useEffect, useRef, useState } from "react";
import { signInWithGoogle, logOut } from "../services/authService.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";
import { useTheme } from "../theme/ThemeContext.jsx";
import InstallAppButton from "./InstallAppButton.jsx";
import PhatakLiveLogo from "./PhatakLiveLogo.jsx";

function getInitials(user) {
  const name = (user?.displayName || user?.email || "").trim();
  if (!name) return "PL";
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function MoonIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HelpIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M9.6 9.2a2.5 2.5 0 0 1 4.8.8c0 1.6-2.4 2-2.4 3.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="12" cy="16.8" r="1" fill="currentColor" />
    </svg>
  );
}

function CrossSenseHeader({
  user,
  onStartTour,
  crossingCount = null,
  statusTone = "clear",
}) {
  const { lang, toggleLang, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [brokenAvatarUrl, setBrokenAvatarUrl] = useState("");
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const onKey = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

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
      setMenuOpen(false);
      await logOut();
    } catch (error) {
      console.error("Sign-out failed:", error);
      setAuthError(t.signOutFailed);
    }
  }

  const subtitleText =
    crossingCount && crossingCount > 0
      ? t.brandCountSubtitle(crossingCount.toLocaleString("en-IN"))
      : t.brandSubtitle;

  return (
    <header className="phatak-navbar">
      <div className="container-max phatak-navbar-inner">
        {/* Signature Streamlined Rail-Carriage Brand Pill */}
        <div className="train-brand-pill">
          <div className="train-brand-mark">
            <PhatakLiveLogo size={20} variant="auto" />
          </div>

          <div className="train-brand-text">
            <span className="train-brand-title">PhatakLive</span>
            <span className="train-brand-sub">{subtitleText}</span>
          </div>

          <span
            className={`live-headlight ${statusTone}`}
            title={t.liveIndicatorTitle}
            aria-hidden="true"
          />
        </div>

        {/* Right Compact Controls */}
        <div className="navbar-controls">
          <div className="header-tools" data-tour="header-tools">
            <button
              type="button"
              className="nav-icon-btn theme-btn"
              onClick={toggleTheme}
              aria-label={isDark ? t.switchToLight : t.switchToDark}
              title={isDark ? t.switchToLight : t.switchToDark}
            >
              {isDark ? <SunIcon /> : <MoonIcon />}
              <span className="nav-btn-label">
                {isDark ? t.themeLightLabel : t.themeDarkLabel}
              </span>
            </button>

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
                className="nav-icon-btn muted icon-only-desktop"
                onClick={onStartTour}
                aria-label={t.helpTourTitle}
                title={t.helpTourTitle}
              >
                <HelpIcon />
              </button>
            )}

            <InstallAppButton />
          </div>

          {user ? (
            <div className="account-wrap" ref={menuRef}>
              <button
                type="button"
                className="avatar-btn"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label={user.displayName || user.email || t.commuterFallback}
                aria-expanded={menuOpen}
              >
                {user.photoURL && brokenAvatarUrl !== user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenAvatarUrl(user.photoURL)}
                  />
                ) : (
                  getInitials(user)
                )}
              </button>

              {menuOpen && (
                <div className="account-popover" role="menu">
                  <div className="account-popover-name">
                    {user.displayName || user.email || t.commuterFallback}
                  </div>
                  <button
                    type="button"
                    className="account-signout-btn"
                    onClick={handleSignOut}
                    role="menuitem"
                  >
                    {t.signOut}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              className="auth-sign-in-btn"
              onClick={handleGoogleSignIn}
              disabled={authLoading}
              aria-label={t.signIn}
            >
              <span className="auth-label-full">
                {authLoading ? t.signingIn : t.signInShort}
              </span>
              <span className="auth-label-short">
                {authLoading ? "…" : t.signInCompact}
              </span>
            </button>
          )}
        </div>
      </div>

      {authError && (
        <div className="container-max">
          <div className="auth-error-bar" role="alert">
            {authError}
          </div>
        </div>
      )}
    </header>
  );
}

export default CrossSenseHeader;
