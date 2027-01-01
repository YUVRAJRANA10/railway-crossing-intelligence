import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext.jsx";
import { useTheme } from "../theme/ThemeContext.jsx";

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

// Compute slippy-map tile offsets relative to the crossing's exact pixel center (0, 0).
function getTileWindow(lat, lon, zoom = 15) {
  const n = 2 ** zoom;
  const xFloat = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yFloat =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

  const centerTileX = Math.floor(xFloat);
  const centerTileY = Math.floor(yFloat);
  const pxInTileX = (xFloat - centerTileX) * 256;
  const pxInTileY = (yFloat - centerTileY) * 256;

  // Render a 2x2 tile grid anchored at (0,0) = exact crossing lat/lon inside a 50%/50% container.
  const startTileX = pxInTileX < 128 ? centerTileX - 1 : centerTileX;
  const startTileY = pxInTileY < 128 ? centerTileY - 1 : centerTileY;
  const originLeft = -(xFloat - startTileX) * 256;
  const originTop = -(yFloat - startTileY) * 256;

  const tiles = [];
  for (let dy = 0; dy < 2; dy++) {
    for (let dx = 0; dx < 2; dx++) {
      const tx = ((startTileX + dx) % n + n) % n;
      const ty = startTileY + dy;
      if (ty < 0 || ty >= n) continue;
      tiles.push({
        x: tx,
        y: ty,
        left: Math.round(originLeft + dx * 256),
        top: Math.round(originTop + dy * 256),
        key: `${zoom}-${tx}-${ty}`,
      });
    }
  }
  return tiles;
}

function MiniMapSvgFallback({ isDark, statusTone }) {
  const bg = isDark ? "#101727" : "#EDF2EC";
  const trackOuter = isDark ? "#24314D" : "#CBD5E1";
  const trackDash = isDark ? "#64748B" : "#94A3B8";
  const road = isDark ? "#1B2640" : "#FFFFFF";
  const accent =
    statusTone === "closed"
      ? isDark
        ? "#EF4444"
        : "#DC2626"
      : statusTone === "closing"
      ? isDark
        ? "#FFB703"
        : "#D97706"
      : isDark
      ? "#22C55E"
      : "#0E9F6E";

  return (
    <svg viewBox="0 0 124 92" className="mini-map-svg-fallback" aria-hidden="true">
      <rect width="124" height="92" fill={bg} />
      <path d="M-6 66 L130 22" stroke={trackOuter} strokeWidth="8" />
      <path d="M-6 66 L130 22" stroke={trackDash} strokeWidth="1.8" strokeDasharray="5 4" />
      <path d="M36 0 L84 92" stroke={road} strokeWidth="9" />
      <circle cx="62" cy="46" r="10" fill={accent} fillOpacity="0.22" />
      <circle cx="62" cy="46" r="4.8" fill={accent} stroke={isDark ? "#0C1220" : "#FFFFFF"} strokeWidth="1.8" />
    </svg>
  );
}

function CrossingMapButton({ crossing, stationCode, statusTone = "clear" }) {
  const { t } = useLanguage();
  const { isDark } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [failedTileKey, setFailedTileKey] = useState("");

  const lat = crossing?.location?.latitude;
  const lon = crossing?.location?.longitude;
  const hasCoords = typeof lat === "number" && typeof lon === "number";
  const tileStyle = isDark ? "dark_all" : "rastertiles/voyager";
  const currentTileKey = `${lat}-${lon}-${tileStyle}`;
  const tileFailed = failedTileKey === currentTileKey;

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen]);

  const tiles = useMemo(() => {
    if (!hasCoords) return [];
    return getTileWindow(lat, lon, 15);
  }, [hasCoords, lat, lon]);

  if (!hasCoords) return null;

  const metaParts = [
    crossing.roadName,
    crossing.area,
    crossing.city,
    crossing.district,
    crossing.state,
  ].filter(Boolean);

  return (
    <>
      <button
        type="button"
        className="mini-map-thumb"
        onClick={() => setIsOpen(true)}
        title={t.tapToEnlargeMap}
        aria-label={t.viewOnMap}
        data-tour="mini-map"
      >
        {!tileFailed ? (
          <>
            <div
              className="mini-map-tiles"
              aria-hidden="true"
              style={{ left: "50%", top: "50%", right: "auto", bottom: "auto", overflow: "visible" }}
            >
              {tiles.map((tile) => (
                <img
                  key={`${tileStyle}-${tile.key}`}
                  className="mini-map-tile-img"
                  src={`https://a.basemaps.cartocdn.com/${tileStyle}/15/${tile.x}/${tile.y}.png`}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  style={{ left: `${tile.left}px`, top: `${tile.top}px` }}
                  onError={() => setFailedTileKey(currentTileKey)}
                />
              ))}
            </div>
            <div className="mini-map-pin-overlay" aria-hidden="true">
              <span className={`mini-map-pin-halo ${statusTone}`} />
              <span className={`mini-map-pin-dot ${statusTone}`} />
            </div>
          </>
        ) : (
          <MiniMapSvgFallback isDark={isDark} statusTone={statusTone} />
        )}

        <span className="mini-map-expand" aria-hidden="true">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
            <path
              d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </button>

      {isOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="modal-card map-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="map-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ minWidth: 0 }}>
                <div className="identity-badges" style={{ marginBottom: 4 }}>
                  {crossing.gateNumber && (
                    <span className="badge-gate">
                      {t.gateWord} {crossing.gateNumber}
                    </span>
                  )}
                  {stationCode && (
                    <span className="badge-station">{stationCode}</span>
                  )}
                </div>
                <h2 id="map-modal-title" className="modal-title">
                  {crossing.name}
                </h2>
                <p className="modal-subtitle">
                  {metaParts.length > 0
                    ? metaParts.join(" • ")
                    : `${lat.toFixed(5)}, ${lon.toFixed(5)}`}
                  {crossing.distanceToStationKm != null
                    ? ` • ${crossing.distanceToStationKm} km`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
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

            <div className="modal-body">
              <div className="map-meta-grid">
                <div className="map-meta-box">
                  <div className="map-meta-label">{t.coordinatesLabel}</div>
                  <div className="map-meta-val">
                    {lat.toFixed(4)}° N, {lon.toFixed(4)}° E
                  </div>
                </div>
                <div className="map-meta-box">
                  <div className="map-meta-label">{t.trackLayoutLabel}</div>
                  <div className="map-meta-val">
                    {crossing.trackCount > 1
                      ? t.multiTracksLabel(crossing.trackCount)
                      : crossing.corridor || t.singleTrackLabel}
                  </div>
                </div>
              </div>

              <a
                className="primary-cta-btn"
                style={{ width: "100%" }}
                href={buildGoogleMapsUrl(lat, lon)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{t.openGoogleMaps}</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M14 4h6v6M10 14 20 4M20 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default CrossingMapButton;
