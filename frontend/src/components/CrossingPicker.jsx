import { useEffect, useMemo, useState } from "react";
import {
  getCrossings,
  getCrossingLocations,
  getNearbyCrossings,
} from "../services/crossingApi.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

const QUICK_CITIES = [
  "Delhi",
  "Chandigarh",
  "Lucknow",
  "Amritsar",
  "Surat",
  "Vadodara",
  "Ahmedabad",
  "Bengaluru",
  "Chennai",
  "Coimbatore",
  "Guwahati",
  "Sealdah",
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
  activeCrossing = null,
  selectedCrossingId,
  onSelect,
  userCoords = null,
  onCoordsUpdate,
  externalOpen = false,
  onExternalClose,
  initialError = "",
  hideTrigger = false,
  statusTone = "clear",
}) {
  const { t } = useLanguage();
  const [internalOpen, setInternalOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedState, setSelectedState] = useState("ALL");
  const [locations, setLocations] = useState([]);
  const [results, setResults] = useState([]);
  const [listLoading, setListLoading] = useState(false);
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

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    getCrossingLocations()
      .then((locs) => {
        if (!cancelled) setLocations(locs);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const trimmed = query.trim();
    const timer = window.setTimeout(async () => {
      setListLoading(true);
      try {
        let fetched = [];
        if (!trimmed && selectedState === "ALL" && userCoords) {
          fetched = await getNearbyCrossings(
            userCoords.latitude,
            userCoords.longitude,
            50
          );
          const nextMap = {};
          for (const item of fetched) {
            if (item.distanceKm != null) nextMap[item._id] = item.distanceKm;
          }
          if (!cancelled) setApiDistanceMap(nextMap);
        } else {
          fetched = await getCrossings({
            q: trimmed || undefined,
            state: selectedState !== "ALL" ? selectedState : undefined,
            limit: 60,
          });
        }
        if (!cancelled) setResults(fetched);
      } catch {
        if (!cancelled) setNearbyError(t.geoError);
      } finally {
        if (!cancelled) setListLoading(false);
      }
    }, trimmed ? 220 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, query, selectedState, userCoords, t.geoError]);

  const totalCrossingsCount = useMemo(
    () => locations.reduce((sum, s) => sum + (s.count || 0), 0),
    [locations]
  );

  const distanceMap = useMemo(() => {
    if (!userCoords) return apiDistanceMap;
    const map = { ...apiDistanceMap };
    for (const c of results) {
      if (
        map[c._id] == null &&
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
  }, [apiDistanceMap, userCoords, results]);

  const activeDistanceKm = useMemo(() => {
    if (
      !userCoords ||
      typeof activeCrossing?.location?.latitude !== "number" ||
      typeof activeCrossing?.location?.longitude !== "number"
    ) {
      return null;
    }
    return computeHaversineKm(
      userCoords.latitude,
      userCoords.longitude,
      activeCrossing.location.latitude,
      activeCrossing.location.longitude
    );
  }, [userCoords, activeCrossing]);

  const sortedResults = useMemo(() => {
    if (Object.keys(distanceMap).length === 0) return results;
    return [...results].sort((a, b) => {
      const da = distanceMap[a._id] ?? Infinity;
      const db = distanceMap[b._id] ?? Infinity;
      return da - db;
    });
  }, [results, distanceMap]);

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
          setSelectedState("ALL");
          setQuery("");
          const nearby = await getNearbyCrossings(latitude, longitude, 50);
          const nextMap = {};
          for (const item of nearby) {
            if (item.distanceKm != null) nextMap[item._id] = item.distanceKm;
          }
          setApiDistanceMap(nextMap);
          setResults(nearby);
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

  const locationDisplayName =
    activeCrossing?.city ||
    activeCrossing?.area ||
    activeCrossing?.name ||
    t.selectCrossing;

  return (
    <>
      {!hideTrigger && (
        <div className="container-max location-bar-wrap" data-tour="location-bar">
          <button
            type="button"
            className="location-bar-btn"
            onClick={() => setInternalOpen(true)}
            aria-label={t.changeLocationAria}
          >
            <span className="location-bar-left">
              <span className={`location-bar-pin ${statusTone}`} aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"
                    fill="currentColor"
                  />
                  <circle cx="12" cy="10" r="2.7" fill="var(--bg-surface)" />
                </svg>
              </span>
              <span className="location-bar-name">{locationDisplayName}</span>
              {activeDistanceKm != null && (
                <span className="location-bar-dist">• {activeDistanceKm} km</span>
              )}
              <span className="location-bar-hint">
                • {t.locationBarHint}
              </span>
            </span>

            <span className="location-bar-right">
              <span>{t.changeBtn}</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="m6 9 6 6 6-6"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </button>
        </div>
      )}

      {isOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={closeModal}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="picker-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 id="picker-modal-title" className="modal-title">
                  {t.pickerTitle}
                </h2>
                <p className="modal-subtitle">
                  {totalCrossingsCount > 0
                    ? t.pickerSubtitle(
                        totalCrossingsCount.toLocaleString("en-IN"),
                        locations.length
                      )
                    : t.pickerSearchPlaceholder}
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeModal}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="modal-body">
              <button
                type="button"
                className="picker-gps-btn"
                onClick={handleFindNearest}
                disabled={nearbyLoading}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="3.2" fill="currentColor" />
                    <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.9" />
                    <path d="M12 2v3m0 14v3M2 12h3m14 0h3" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                  </svg>
                  <span>{nearbyLoading ? t.findingNearest : t.useCurrentLocation}</span>
                </span>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>GPS</span>
              </button>

              <div className="picker-search-wrap">
                <span className="picker-search-icon" aria-hidden="true">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
                    <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
                    <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </span>
                <input
                  type="search"
                  className="picker-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t.pickerSearchPlaceholder}
                  autoFocus
                />
              </div>

              {nearbyError && (
                <div className="picker-error" role="alert">
                  {nearbyError}
                </div>
              )}

              {locations.length > 1 && (
                <div className="picker-chips">
                  <button
                    type="button"
                    className={`picker-chip ${selectedState === "ALL" ? "active" : ""}`}
                    onClick={() => setSelectedState("ALL")}
                  >
                    {t.allDistricts}
                    {totalCrossingsCount > 0
                      ? ` (${totalCrossingsCount.toLocaleString("en-IN")})`
                      : ""}
                  </button>
                  {locations.map((loc) => (
                    <button
                      key={loc.state}
                      type="button"
                      className={`picker-chip ${
                        selectedState === loc.state ? "active" : ""
                      }`}
                      onClick={() => {
                        setSelectedState(loc.state);
                        setQuery("");
                      }}
                    >
                      {loc.state} ({loc.count.toLocaleString("en-IN")})
                    </button>
                  ))}
                </div>
              )}

              <div>
                <div className="picker-section-label" style={{ marginBottom: 6 }}>
                  {t.popularCities}
                </div>
                <div className="picker-chips wrap" aria-label={t.popularCities}>
                  {QUICK_CITIES.map((cityName) => (
                    <button
                      key={cityName}
                      type="button"
                      className={`picker-chip muted ${
                        query.trim().toLowerCase() === cityName.toLowerCase()
                          ? "active"
                          : ""
                      }`}
                      onClick={() => {
                        setSelectedState("ALL");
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
              </div>

              <div className="picker-list">
                {listLoading ? (
                  <div className="picker-empty">{t.connecting}</div>
                ) : sortedResults.length === 0 ? (
                  <div className="picker-empty">{t.pickerEmpty}</div>
                ) : (
                  sortedResults.map((item) => {
                    const isSelected = item._id === selectedCrossingId;
                    const dist = distanceMap[item._id];
                    const subtitle = [
                      item.gateNumber ? `${t.gateWord} ${item.gateNumber}` : null,
                      item.area,
                      item.city,
                      item.district,
                      item.state,
                    ]
                      .filter(Boolean)
                      .join(" • ");

                    return (
                      <button
                        key={item._id}
                        type="button"
                        className={`picker-item ${isSelected ? "selected" : ""}`}
                        onClick={() => {
                          onSelect(item);
                          closeModal();
                        }}
                      >
                        <div className="picker-item-main">
                          <div className="picker-item-name">
                            <span>{item.name}</span>
                            {item.dataSource?.stationCode && (
                              <span className="badge-station">
                                {item.dataSource.stationCode}
                              </span>
                            )}
                          </div>
                          {subtitle && (
                            <div className="picker-item-meta">{subtitle}</div>
                          )}
                        </div>
                        {dist != null && (
                          <span className="picker-item-dist">{dist} km</span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default CrossingPicker;
