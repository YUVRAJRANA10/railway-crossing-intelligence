import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";

import { auth } from "./firebase.js";

import CommuterFlash from "./components/CommuterFlash.jsx";
import CrossSenseHeader from "./components/CrossSenseHeader.jsx";
import CrossingStatusHero from "./components/CrossingStatusHero.jsx";
import ChronoStream from "./components/ChronoStream.jsx";
import CrossingMapButton from "./components/CrossingMapButton.jsx";
import CrossingPicker from "./components/CrossingPicker.jsx";
import LocationWelcome from "./components/LocationWelcome.jsx";
import PeakHoursCard from "./components/PeakHoursCard.jsx";
import AppFooter from "./components/AppFooter.jsx";
import SpotlightTour, { hasCompletedTour } from "./components/SpotlightTour.jsx";
import { useLanguage } from "./i18n/LanguageContext.jsx";

import {
  getCrossingBySlug,
  getCrossingLocations,
  getCrossingStatus,
} from "./services/crossingApi.js";

import "./App.css";

const LAST_CROSSING_KEY = "crosssense_last_crossing_id";
const USER_COORDS_KEY = "crosssense_user_coords";

function loadSavedCoords() {
  try {
    const raw = window.localStorage.getItem(USER_COORDS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      typeof parsed?.latitude === "number" &&
      typeof parsed?.longitude === "number"
    ) {
      return parsed;
    }
  } catch {
    // Ignore storage errors.
  }
  return null;
}

function saveUserCoords(coords) {
  if (!coords) return;
  try {
    window.localStorage.setItem(USER_COORDS_KEY, JSON.stringify(coords));
  } catch {
    // Ignore storage errors.
  }
}

function App() {
  const { t } = useLanguage();

  // Authentication state
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  // Onboarding spotlight tour state
  const [tourOpen, setTourOpen] = useState(false);
  const [footerPickerOpen, setFooterPickerOpen] = useState(false);

  // Dynamic network summary counts (zero RailRadar cost — Mongo aggregation only)
  const [totalCrossings, setTotalCrossings] = useState(null);
  const [stateCount, setStateCount] = useState(null);

  // Live hero status tone synced to navbar headlight dot & mini-map pin
  const [statusTone, setStatusTone] = useState("clear");

  // Crossing & location state
  const [selectedCrossingId, setSelectedCrossingId] = useState("");
  const [needsLocationChoice, setNeedsLocationChoice] = useState(false);
  const [welcomePickerOpen, setWelcomePickerOpen] = useState(false);
  const [welcomePickerError, setWelcomePickerError] = useState("");
  const [userCoords, setUserCoords] = useState(loadSavedCoords);

  // Crossing status state
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const handleSelectCrossing = (crossing, coords = null) => {
    if (!crossing?._id) return;
    if (coords) {
      setUserCoords(coords);
      saveUserCoords(coords);
    }
    setNeedsLocationChoice(false);
    setWelcomePickerOpen(false);
    setWelcomePickerError("");
    setSelectedCrossingId(crossing._id);
    try {
      window.localStorage.setItem(LAST_CROSSING_KEY, crossing._id);
    } catch {
      // Ignore storage errors.
    }
    if (crossing.slug) {
      window.history.replaceState(null, "", `/c/${crossing.slug}`);
    }
  };

  // Load lightweight pan-India crossing count once for the navbar & welcome badge.
  useEffect(() => {
    let cancelled = false;
    getCrossingLocations()
      .then((locs) => {
        if (cancelled || !Array.isArray(locs) || locs.length === 0) return;
        setStateCount(locs.length);
        setTotalCrossings(locs.reduce((sum, s) => sum + (s.count || 0), 0));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Restore the Firebase authentication session.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        setUser(currentUser);
        setAuthReady(true);
      },
      (authError) => {
        console.error("Authentication state error:", authError);
        setAuthReady(true);
      }
    );

    return unsubscribe;
  }, []);

  // Resolve initial crossing cleanly without downloading thousands of crossings
  // and without calling RailRadar on any random station.
  useEffect(() => {
    let cancelled = false;

    async function resolveInitialCrossing() {
      try {
        setLoading(true);
        setError(null);

        const match = window.location.pathname.match(/^\/c\/([^/]+)\/?$/i);
        if (match) {
          const urlSlug = decodeURIComponent(match[1]).toLowerCase();
          const bySlug = await getCrossingBySlug(urlSlug);
          if (cancelled) return;
          if (bySlug?._id) {
            setSelectedCrossingId(bySlug._id);
            return;
          }
        }

        try {
          const savedId = window.localStorage.getItem(LAST_CROSSING_KEY);
          if (savedId) {
            setSelectedCrossingId(savedId);
            return;
          }
        } catch {
          // Ignore storage errors.
        }

        if (!cancelled) {
          setNeedsLocationChoice(true);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to initialize crossing.");
          setLoading(false);
        }
      }
    }

    resolveInitialCrossing();

    return () => {
      cancelled = true;
    };
  }, []);

  // Load train information whenever the selected crossing changes.
  useEffect(() => {
    if (!selectedCrossingId) return;

    let cancelled = false;

    async function loadCrossingStatus() {
      try {
        setLoading(true);
        setError(null);
        setData(null);

        const response = await getCrossingStatus(selectedCrossingId);
        if (!cancelled) {
          setData(response);
        }
      } catch (err) {
        if (!cancelled) {
          try {
            window.localStorage.removeItem(LAST_CROSSING_KEY);
          } catch {
            // Ignore storage errors.
          }
          setError(err.message || "Failed to load crossing status.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadCrossingStatus();

    return () => {
      cancelled = true;
    };
  }, [selectedCrossingId]);

  // Auto-launch the live spotlight tour once for first-time visitors after their crossing loads.
  useEffect(() => {
    if (!authReady || loading || error || needsLocationChoice || !data?.crossing) {
      return;
    }
    if (hasCompletedTour()) return;

    const timer = window.setTimeout(() => setTourOpen(true), 450);
    return () => window.clearTimeout(timer);
  }, [authReady, loading, error, needsLocationChoice, data?.crossing]);

  if (!authReady) {
    return (
      <main className="app-shell">
        <div className="loading-screen">
          <div className="loading-dot" />
          <span className="loading-label">{t.initializing}</span>
        </div>
      </main>
    );
  }

  // First-time visitor location selector (runs before any RailRadar API call!).
  if (needsLocationChoice && !selectedCrossingId) {
    return (
      <main className="app-shell" style={{ paddingBottom: 0 }}>
        <CrossSenseHeader user={user} crossingCount={totalCrossings} />
        <LocationWelcome
          totalCrossings={totalCrossings}
          stateCount={stateCount}
          onSelectCrossing={handleSelectCrossing}
          onOpenManualPicker={(coords = null, errMsg = "") => {
            if (coords) {
              setUserCoords(coords);
              saveUserCoords(coords);
            }
            setWelcomePickerError(errMsg || "");
            setWelcomePickerOpen(true);
          }}
        />
        <CrossingPicker
          selectedCrossingId={selectedCrossingId}
          onSelect={handleSelectCrossing}
          userCoords={userCoords}
          onCoordsUpdate={(coords) => {
            setUserCoords(coords);
            saveUserCoords(coords);
          }}
          externalOpen={welcomePickerOpen}
          onExternalClose={() => setWelcomePickerOpen(false)}
          initialError={welcomePickerError}
          hideTrigger
        />
      </main>
    );
  }

  if (loading) {
    return (
      <main className="app-shell">
        <CrossSenseHeader user={user} crossingCount={totalCrossings} />
        <div className="loading-screen">
          <div className="loading-dot" />
          <span className="loading-label">{t.connecting}</span>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="app-shell">
        <CrossSenseHeader user={user} crossingCount={totalCrossings} />
        <div className="error-screen">
          <div className="error-icon">!</div>
          <h1>{t.connectionErrorTitle}</h1>
          <p>{error}</p>
          <button
            type="button"
            className="primary-cta-btn"
            onClick={() => window.location.reload()}
          >
            {t.retry}
          </button>
        </div>
      </main>
    );
  }

  if (!data || !data.crossing) {
    return null;
  }

  const activeCrossing = data.crossing;
  const crossingId = activeCrossing._id || activeCrossing.id;

  const identityMetaParts = [
    activeCrossing.corridor,
    activeCrossing.trackCount > 1
      ? t.multiTracksLabel(activeCrossing.trackCount)
      : null,
    activeCrossing.district,
  ].filter(Boolean);

  return (
    <main className="app-shell">
      {/* Signature Vector-Train Navbar */}
      <CrossSenseHeader
        user={user}
        crossingCount={totalCrossings}
        statusTone={statusTone}
        onStartTour={() => setTourOpen(true)}
      />

      {/* Obvious Separate Full-Width Location Bar */}
      <CrossingPicker
        activeCrossing={{
          ...activeCrossing,
          stationCode: data.station?.code,
        }}
        selectedCrossingId={selectedCrossingId}
        onSelect={handleSelectCrossing}
        userCoords={userCoords}
        onCoordsUpdate={(coords) => {
          setUserCoords(coords);
          saveUserCoords(coords);
        }}
        externalOpen={footerPickerOpen}
        onExternalClose={() => setFooterPickerOpen(false)}
        statusTone={statusTone}
      />

      {/* Main Responsive 12-Col Grid */}
      <div className="container-max dashboard-main">
        <div className="dashboard-col-left">
          {/* Crossing Identity Strip + Watermark-Free Mini-Map */}
          <section className="identity-card">
            <div className="identity-info">
              <div className="identity-badges">
                {activeCrossing.gateNumber && (
                  <span className="badge-gate">
                    {t.gateWord} {activeCrossing.gateNumber}
                  </span>
                )}
                {data.station?.code && (
                  <span className="badge-station">{data.station.code}</span>
                )}
                {typeof activeCrossing.location?.latitude === "number" &&
                  typeof activeCrossing.location?.longitude === "number" && (
                    <span className="identity-coords">
                      {activeCrossing.location.latitude.toFixed(4)}° N,{" "}
                      {activeCrossing.location.longitude.toFixed(4)}° E
                    </span>
                  )}
              </div>

              <h1 className="identity-title">{activeCrossing.name}</h1>

              {identityMetaParts.length > 0 && (
                <p className="identity-meta">{identityMetaParts.join(" • ")}</p>
              )}
            </div>

            <CrossingMapButton
              crossing={activeCrossing}
              stationCode={data.station?.code}
              statusTone={statusTone}
            />
          </section>

          {/* Primary Estimated Crossing Status Hero & Live Votes */}
          <CrossingStatusHero
            trains={data.trains || []}
            crossingId={crossingId}
            user={user}
            predictionCycleId={data.predictionCycleId}
            predictedState={data.predictedState}
            dataComplete={data.dataComplete}
            dataWarning={data.dataWarning}
            freshness={data.freshness}
            onStatusToneChange={setStatusTone}
            onCycleChanged={(payload) => {
              setData((current) =>
                current
                  ? {
                      ...current,
                      predictionCycleId: payload.predictionCycleId,
                      predictedState: payload.predictedState,
                    }
                  : current
              );
            }}
          />

          {/* Strong-history peak-hour insights (stays hidden until >= 7 days & >= 20 closures) */}
          <PeakHoursCard crossingId={crossingId} />
        </div>

        <div className="dashboard-col-right">
          {/* Train Timeline (Next 2 Hours) */}
          <ChronoStream
            trains={data.trains || []}
            closures={data.closures || []}
          />
        </div>
      </div>

      {/* Full-bleed Rally-style Footer */}
      <AppFooter
        onStartTour={() => setTourOpen(true)}
        onChangeCrossing={() => setFooterPickerOpen(true)}
      />

      {/* Commuter Flash Pill FAB + Live Chat Sheet */}
      <CommuterFlash
        crossingId={crossingId}
        crossingName={activeCrossing.name}
        gateNumber={activeCrossing.gateNumber}
        user={user}
      />

      {/* First-time live spotlight tutorial (also replayable via ? button) */}
      <SpotlightTour open={tourOpen} onClose={() => setTourOpen(false)} />
    </main>
  );
}

export default App;
