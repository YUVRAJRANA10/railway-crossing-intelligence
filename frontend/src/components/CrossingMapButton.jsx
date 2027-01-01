import { useEffect, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext.jsx";

function buildOsmEmbedUrl(lat, lon) {
  const deltaLat = 0.0045;
  const deltaLon = 0.0065;
  const bbox = [
    (lon - deltaLon).toFixed(6),
    (lat - deltaLat).toFixed(6),
    (lon + deltaLon).toFixed(6),
    (lat + deltaLat).toFixed(6),
  ].join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(6)},${lon.toFixed(6)}`;
}

function buildGoogleMapsUrl(lat, lon) {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lon.toFixed(6)}`;
}

function CrossingMapButton({ crossing, stationCode }) {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);

  const lat = crossing?.location?.latitude;
  const lon = crossing?.location?.longitude;
  const hasCoords = typeof lat === "number" && typeof lon === "number";

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen]);

  if (!hasCoords) return null;

  const metaParts = [
    crossing.roadName,
    crossing.area,
    crossing.city,
    crossing.district,
  ].filter(Boolean);

  return (
    <>
      <button
        type="button"
        className="map-pin-trigger"
        onClick={() => setIsOpen(true)}
        title={t.viewOnMap}
        aria-label={t.viewOnMap}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.8" />
        </svg>
        <span>{t.mapBtn}</span>
      </button>

      {isOpen && (
        <div
          className="install-modal-backdrop"
          role="presentation"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="install-modal map-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="map-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="install-modal-header">
              <div>
                <h2 id="map-modal-title" className="install-modal-title">
                  {crossing.name}
                </h2>
                <p className="install-modal-subtitle">
                  {metaParts.length > 0
                    ? metaParts.join(" • ")
                    : `${lat.toFixed(5)}, ${lon.toFixed(5)}`}
                  {stationCode ? ` • ${stationCode}` : ""}
                  {crossing.distanceToStationKm != null
                    ? ` (${crossing.distanceToStationKm} km)`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                className="install-close-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Close map"
              >
                ×
              </button>
            </div>

            <div className="map-iframe-wrap">
              <iframe
                title={crossing.name}
                src={buildOsmEmbedUrl(lat, lon)}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>

            <div className="map-modal-footer">
              <span className="map-coords">
                {lat.toFixed(5)}, {lon.toFixed(5)}
                {crossing.trackCount > 1 ? ` • ${crossing.trackCount} tracks` : ""}
              </span>
              <a
                className="map-external-link"
                href={buildGoogleMapsUrl(lat, lon)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t.openGoogleMaps} ↗
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default CrossingMapButton;
