import { useEffect, useMemo, useState } from "react";
import {
  getCrossings,
  getCrossingLocations,
  getNearbyCrossings,
} from "../services/crossingApi.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

const QUICK_CITIES = [
  "Lalru",
  "Ambala",
  "Chandigarh",
  "Patiala",
  "Ludhiana",
  "Jalandhar",
  "Amritsar",
  "Bathinda",
  "Delhi",
  "Gurugram",
  "Jammu",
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

  // Fetch dynamic state summary counts whenever modal opens.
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

  // Server-side search / state filter / nearby list (scales smoothly to 50,000+ crossings!).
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

  const totalCrossingsCount = useMemo(() => {
    return locations.reduce((sum, s) => sum + (s.count || 0), 0);
  }, [locations]);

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

  return (
    <>
      {!hideTrigger && (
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
              {activeCrossing?.name || t.selectCrossing}
              {activeCrossing?.stationCode
                ? ` • ${activeCrossing.stationCode}`
                : activeCrossing?.dataSource?.stationCode
                ? ` • ${activeCrossing.dataSource.stationCode}`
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
                  {totalCrossingsCount > 0
                    ? t.pickerSubtitle(totalCrossingsCount)
                    : t.pickerSearchPlaceholder}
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

            {locations.length > 1 && (
              <div className="picker-chips">
                <button
                  type="button"
                  className={`picker-chip ${selectedState === "ALL" ? "active" : ""}`}
                  onClick={() => setSelectedState("ALL")}
                >
                  {t.allDistricts}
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
                    {loc.state} ({loc.count})
                  </button>
                ))}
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
                    item.area,
                    item.city,
                    item.district,
                    item.state,
                    item.dataSource?.stationCode,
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
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default CrossingPicker;
