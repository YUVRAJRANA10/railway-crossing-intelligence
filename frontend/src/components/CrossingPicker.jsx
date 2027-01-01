import { useEffect, useMemo, useState } from "react";
import { getNearbyCrossings } from "../services/crossingApi.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

const QUICK_CITIES = [
  "Lalru",
  "Ambala",
  "Patiala",
  "Ludhiana",
  "Jalandhar",
  "Amritsar",
  "Bathinda",
];

function computeHaversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

function CrossingPicker({
  crossings = [],
  selectedCrossingId,
  onSelect,
  userCoords = null,
  onCoordsUpdate,
  externalOpen = false,
  onExternalClose,
  initialError = "",
  hideTrigger = false,
}) {
  const { t } = useLanguage();
  const [internalOpen, setInternalOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("ALL");
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState("");
  const [apiDistanceMap, setApiDistanceMap] = useState({});

  const isOpen = externalOpen || internalOpen;

  const closeModal = () => {
    setInternalOpen(false);
    setNearbyError("");
    onExternalClose?.();
  };

  useEffect(() => {
    if (isOpen && initialError) {
      setNearbyError(initialError);
    }
  }, [isOpen, initialError]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event) => {
      if (event.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen]);

  const currentCrossing =
    crossings.find((c) => c._id === selectedCrossingId) || crossings[0];

  // Auto-compute distances client-side whenever we have saved user GPS coordinates.
  const distanceMap = useMemo(() => {
    if (Object.keys(apiDistanceMap).length > 0) return apiDistanceMap;
    if (!userCoords) return {};
    const map = {};
    for (const c of crossings) {
      if (
        typeof c.location?.latitude === "number" &&
        typeof c.location?.longitude === "number"
      ) {
        map[c._id] = computeHaversineKm(
          userCoords.latitude,
          userCoords.longitude,
          c.location.latitude,
          c.location.longitude
        );
      }
    }
    return map;
  }, [apiDistanceMap, userCoords, crossings]);

  const activeDistanceKm =
    currentCrossing && distanceMap[currentCrossing._id] != null
      ? distanceMap[currentCrossing._id]
      : null;

  const districts = useMemo(() => {
    const set = new Set();
    for (const c of crossings) {
      if (c.district) set.add(c.district);
    }
    return ["ALL", ...Array.from(set).sort()];
  }, [crossings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = crossings.filter((c) => {
      if (selectedDistrict !== "ALL" && c.district !== selectedDistrict) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        c.name,
        c.gateNumber,
        c.city,
        c.district,
        c.area,
        c.roadName,
        c.state,
        c.dataSource?.stationCode,
        c.dataSource?.stationName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    if (Object.keys(distanceMap).length > 0) {
      return [...list].sort((a, b) => {
        const da = distanceMap[a._id] ?? Infinity;
        const db = distanceMap[b._id] ?? Infinity;
        return da - db;
      });
    }
    return list;
  }, [crossings, query, selectedDistrict, distanceMap]);

  async function handleFindNearest() {
    setNearbyError("");
    if (!navigator.geolocation) {
      setNearbyError(t.geoNotSupported);
      return;
    }

    setNearbyLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          onCoordsUpdate?.({ latitude, longitude });
          const results = await getNearbyCrossings(latitude, longitude, 50);
          const nextMap = {};
          for (const item of results) {
            nextMap[item._id] = item.distanceKm;
          }
          setApiDistanceMap(nextMap);
          setSelectedDistrict("ALL");
          setQuery("");
        } catch {
          setNearbyError(t.geoError);
        } finally {
          setNearbyLoading(false);
        }
      },
      () => {
        setNearbyError(t.geoDenied);
        setNearbyLoading(false);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }

  if (crossings.length <= 1 && !externalOpen) {
    return null;
  }

  return (
    <>
      {!hideTrigger && crossings.length > 1 && (
        <div className="crossing-picker-bar">
          <button
            type="button"
            className="crossing-picker-trigger"
            onClick={() => setInternalOpen(true)}
          >
            <span className="crossing-picker-trigger-label">
              {t.changeCrossing}
            </span>
            <strong className="crossing-picker-trigger-value">
              {currentCrossing?.name || t.selectCrossing}
              {currentCrossing?.dataSource?.stationCode
                ? ` • ${currentCrossing.dataSource.stationCode}`
                : ""}
              {activeDistanceKm != null ? ` • ${activeDistanceKm} km` : ""}
            </strong>
            <span className="crossing-picker-chevron" aria-hidden="true">
              ▾
            </span>
          </button>
        </div>
      )}

      {isOpen && (
        <div
          className="install-modal-backdrop"
          role="presentation"
          onClick={closeModal}
        >
          <div
            className="install-modal picker-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="picker-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="install-modal-header">
              <div>
                <h2 id="picker-modal-title" className="install-modal-title">
                  {t.pickerTitle}
                </h2>
                <p className="install-modal-subtitle">
                  {t.pickerSubtitle(crossings.length)}
                </p>
              </div>
              <button
                type="button"
                className="install-close-btn"
                onClick={closeModal}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="picker-controls">
              <input
                type="search"
                className="picker-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.pickerSearchPlaceholder}
                autoFocus
              />
              <button
                type="button"
                className="picker-nearest-btn"
                onClick={handleFindNearest}
                disabled={nearbyLoading}
              >
                {nearbyLoading ? t.findingNearest : t.nearestToMe}
              </button>
            </div>

            {nearbyError && (
              <div className="picker-error" role="alert">
                {nearbyError}
              </div>
            )}

            <div className="picker-chips" aria-label={t.popularCities}>
              {QUICK_CITIES.map((cityName) => (
                <button
                  key={cityName}
                  type="button"
                  className={`picker-chip ${
                    query.trim().toLowerCase() === cityName.toLowerCase()
                      ? "active"
                      : ""
                  }`}
                  onClick={() => {
                    setSelectedDistrict("ALL");
                    setQuery(
                      query.trim().toLowerCase() === cityName.toLowerCase()
                        ? ""
                        : cityName
                    );
                  }}
                >
                  {cityName}
                </button>
              ))}
            </div>

            {districts.length > 2 && districts.length <= 12 && (
              <div className="picker-chips">
                {districts.map((dist) => (
                  <button
                    key={dist}
                    type="button"
                    className={`picker-chip ${
                      selectedDistrict === dist ? "active" : ""
                    }`}
                    onClick={() => setSelectedDistrict(dist)}
                  >
                    {dist === "ALL" ? t.allDistricts : dist}
                  </button>
                ))}
              </div>
            )}

            <div className="picker-list">
              {filtered.length === 0 ? (
                <div className="picker-empty">{t.pickerEmpty}</div>
              ) : (
                <>
                  {filtered.slice(0, 60).map((item) => {
                    const isSelected = item._id === selectedCrossingId;
                    const dist = distanceMap[item._id];
                    const subtitle = [
                      item.area,
                      item.city,
                      item.district,
                      item.dataSource?.stationCode,
                    ]
                      .filter(Boolean)
                      .join(" • ");

                    return (
                      <button
                        key={item._id}
                        type="button"
                        className={`picker-item ${
                          isSelected ? "selected" : ""
                        }`}
                        onClick={() => {
                          onSelect(item);
                          closeModal();
                        }}
                      >
                        <div className="picker-item-main">
                          <span className="picker-item-name">
                            {item.name}
                            {item.gateNumber
                              ? ` (${t.gateWord} ${item.gateNumber})`
                              : ""}
                          </span>
                          {subtitle && (
                            <span className="picker-item-meta">{subtitle}</span>
                          )}
                        </div>
                        {dist != null && (
                          <span className="picker-item-dist">{dist} km</span>
                        )}
                      </button>
                    );
                  })}
                  {filtered.length > 60 && (
                    <div className="picker-empty">
                      Showing 60 of {filtered.length} — search or tap Nearest to narrow down.
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default CrossingPicker;
