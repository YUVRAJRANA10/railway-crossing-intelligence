import { useEffect, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext.jsx";

function buildOsmEmbedUrl(lat, lon, deltaLat = 0.0045, deltaLon = 0.0065) {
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
        className="mini-map-thumb"
        onClick={() => setIsOpen(true)}
        title={t.tapToEnlargeMap}
        aria-label={t.viewOnMap}
      >
        <iframe
          className="mini-map-iframe"
          title={`${crossing.name} preview`}
          src={buildOsmEmbedUrl(lat, lon, 0.0028, 0.004)}
          loading="lazy"
          tabIndex={-1}
          referrerPolicy="no-referrer-when-downgrade"
        />
        <span className="mini-map-expand" aria-hidden="true">⤢</span>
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
