import { useState } from "react";
import { getNearbyCrossings } from "../services/crossingApi.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

function LocationWelcome({
  onSelectCrossing,
  onOpenManualPicker,
  totalCrossings = null,
  stateCount = null,
}) {
  const { lang, setLang, t } = useLanguage();
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState("");

  function handleUseLocation() {
    setNotice("");
    if (!navigator.geolocation) {
      setNotice(t.geoNotSupported);
      onOpenManualPicker();
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const nearby = await getNearbyCrossings(latitude, longitude, 50);
          if (nearby.length > 0) {
            onSelectCrossing(nearby[0], { latitude, longitude });
          } else {
            onOpenManualPicker({ latitude, longitude });
          }
        } catch {
          setNotice(t.geoError);
          onOpenManualPicker();
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        onOpenManualPicker(null, t.geoDenied);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }

  const badgeLabel =
    totalCrossings && stateCount
      ? t.welcomeCoverageBadge(
          totalCrossings.toLocaleString("en-IN"),
          stateCount
        )
      : t.welcomeCoverageFallback;

  return (
    <section
      className="location-welcome-screen"
      role="region"
      aria-label={t.welcomeTitle}
    >
      <div className="location-welcome-card">
        <div className="location-welcome-top">
          <div className="segmented-toggle" role="group" aria-label="Language">
            <button
              type="button"
              className={`segmented-btn ${lang === "en" ? "active" : ""}`}
              onClick={() => setLang("en")}
            >
              EN
            </button>
            <button
              type="button"
              className={`segmented-btn ${lang === "hi" ? "active" : ""}`}
              onClick={() => setLang("hi")}
            >
              हिंदी
            </button>
          </div>
        </div>

        <div className="location-welcome-pin" aria-hidden="true">
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"
              fill="currentColor"
              fillOpacity="0.16"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="10" r="2.7" fill="currentColor" />
          </svg>
        </div>

        <span className="location-welcome-badge">{badgeLabel}</span>

        <h1 className="location-welcome-title">{t.welcomeTitle}</h1>
        <p className="location-welcome-body">{t.welcomeBody}</p>

        <div className="location-welcome-actions">
          <button
            type="button"
            className="primary-cta-btn location-welcome-primary"
            onClick={handleUseLocation}
            disabled={locating}
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="3.5" fill="currentColor" />
              <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.9" />
              <path d="M12 2v3m0 14v3M2 12h3m14 0h3" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
            <span>{locating ? t.locatingNearest : t.useCurrentLocation}</span>
          </button>

          <button
            type="button"
            className="location-welcome-secondary"
            onClick={() => onOpenManualPicker()}
            disabled={locating}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
              <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span>{t.pickManually}</span>
          </button>
        </div>

        {notice && <p className="picker-error">{notice}</p>}

        <p className="location-welcome-privacy">{t.welcomePrivacy}</p>
      </div>
    </section>
  );
}

export default LocationWelcome;
