import { useState } from "react";
import { signInWithGoogle, logOut } from "../services/authService.js";
import InstallAppButton from "./InstallAppButton.jsx";

function CrossSenseHeader({ user }) {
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
          ? "Sign-in cancelled."
          : "Unable to sign in. Please try again."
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
      setAuthError("Unable to sign out. Please try again.");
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

          <div className="brand-subtitle">
            RAILWAY CROSSING INTELLIGENCE
          </div>
        </div>
      </div>

      <div className="header-actions">
        <InstallAppButton />

        {user ? (
          <div className="user-account">
            {user.photoURL && (
              <img
                src={user.photoURL}
                alt=""
                className="user-avatar"
              />
            )}

            <span className="user-name">
              {user.displayName || user.email || "Commuter"}
            </span>

            <button
              type="button"
              className="auth-button"
              onClick={handleSignOut}
            >
              Sign out
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="auth-button"
            onClick={handleGoogleSignIn}
            disabled={authLoading}
          >
            {authLoading ? "Signing in..." : "Sign in with Google"}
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
