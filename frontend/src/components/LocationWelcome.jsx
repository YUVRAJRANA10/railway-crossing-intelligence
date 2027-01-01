import { useState } from "react";
import { getNearbyCrossings } from "../services/crossingApi.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

function LocationWelcome({ onSelectCrossing, onOpenManualPicker }) {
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
        // Denied / unavailable → smoothly open the searchable picker.
        setLocating(false);
        onOpenManualPicker(null, t.geoDenied);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }

  return (
    <section className="location-welcome" role="region" aria-label={t.welcomeTitle}>
      <div className="location-welcome-pin" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <path
            d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="10" r="2.6" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </div>

      <h1 className="location-welcome-title">{t.welcomeTitle}</h1>
      <p className="location-welcome-body">{t.welcomeBody}</p>

      <div className="tour-lang-picker location-welcome-lang">
        <button
          type="button"
          className={`tour-lang-btn ${lang === "en" ? "active" : ""}`}
          onClick={() => setLang("en")}
        >
          English
        </button>
        <button
          type="button"
          className={`tour-lang-btn ${lang === "hi" ? "active" : ""}`}
          onClick={() => setLang("hi")}
        >
          हिंदी
        </button>
      </div>

      <div className="location-welcome-actions">
        <button
          type="button"
          className="install-primary-btn location-welcome-primary"
          onClick={handleUseLocation}
          disabled={locating}
        >
          {locating ? t.locatingNearest : t.useCurrentLocation}
        </button>

        <button
          type="button"
          className="location-welcome-secondary"
          onClick={() => onOpenManualPicker()}
          disabled={locating}
        >
          {t.pickManually}
        </button>
      </div>

      {notice && <p className="picker-error">{notice}</p>}
    </section>
  );
}

export default LocationWelcome;
