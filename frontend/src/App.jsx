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
import SpotlightTour, { hasCompletedTour } from "./components/SpotlightTour.jsx";
import { useLanguage } from "./i18n/LanguageContext.jsx";

import {
  getCrossings,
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

  // Crossing & location state
  const [crossings, setCrossings] = useState([]);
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

  // Load available crossings from MongoDB without calling RailRadar on any random station.
  useEffect(() => {
    let cancelled = false;

    async function loadCrossings() {
      try {
        setLoading(true);
        setError(null);

        const crossingList = await getCrossings();

        if (cancelled) return;

        setCrossings(crossingList);

        if (!crossingList || crossingList.length === 0) {
          throw new Error("No active railway crossings are available.");
        }

        // 1. Honor shareable URL deep link (/c/<slug>) first.
        const match = window.location.pathname.match(/^\/c\/([^/]+)\/?$/i);
        if (match) {
          const urlSlug = decodeURIComponent(match[1]).toLowerCase();
          const bySlug = crossingList.find(
            (crossing) => crossing.slug?.toLowerCase() === urlSlug
          );
          if (bySlug) {
            setSelectedCrossingId(bySlug._id);
            return;
          }
        }

        // 2. Returning visitor: restore last-visited crossing instantly.
        try {
          const savedId = window.localStorage.getItem(LAST_CROSSING_KEY);
          if (savedId && crossingList.some((c) => c._id === savedId)) {
            setSelectedCrossingId(savedId);
            return;
          }
        } catch {
          // Ignore storage errors.
        }

        // 3. Single crossing available: just open it directly.
        if (crossingList.length === 1) {
          setSelectedCrossingId(crossingList[0]._id);
          return;
        }

        // 4. First-time visitor on "/": ask for location / crossing BEFORE spending RailRadar quota!
        setNeedsLocationChoice(true);
        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to load railway crossings.");
          setLoading(false);
        }
      }
    }

    loadCrossings();

    return () => {
      cancelled = true;
    };
  }, []);

  // Load train information whenever the selected crossing changes.
  useEffect(() => {
    if (!selectedCrossingId) {
      return;
    }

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
          <div className="loading-dot"></div>
          {t.initializing}
        </div>
      </main>
    );
  }

  // First-time visitor location selector (runs before any RailRadar API call!).
  if (needsLocationChoice && !selectedCrossingId) {
    return (
      <main className="app-shell">
        <div className="dashboard">
          <CrossSenseHeader user={user} />
          <LocationWelcome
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
            crossings={crossings}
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
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="app-shell">
        <div className="loading-screen">
          <div className="loading-dot"></div>
          {t.connecting}
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="app-shell">
        <div className="error-screen">
          <div className="error-icon">!</div>

          <h1>{t.connectionErrorTitle}</h1>

          <p>{error}</p>

          <button type="button" onClick={() => window.location.reload()}>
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

  return (
    <main className="app-shell">
      <div className="dashboard">
        {/* Header with Google sign-in / user account */}
        <CrossSenseHeader user={user} onStartTour={() => setTourOpen(true)} />

        {/* Crossing identity bar + visible mini-map thumbnail in top corner */}
        <div className="crossing-top-strip">
          <div className="location-label crossing-top-label">
            <span>{activeCrossing.name.toUpperCase()}</span>
            {activeCrossing.gateNumber && (
              <>
                <span>•</span>
                <span>
                  {t.gateWord} {activeCrossing.gateNumber}
                </span>
              </>
            )}
            <span>•</span>
            <span>{data.station?.code || t.stationFallback}</span>
          </div>

          <CrossingMapButton
            crossing={activeCrossing}
            stationCode={data.station?.code}
          />
        </div>

        {/* Searchable crossing picker (auto-sorted by distance when GPS is known) */}
        <CrossingPicker
          crossings={crossings}
          selectedCrossingId={selectedCrossingId}
          onSelect={handleSelectCrossing}
          userCoords={userCoords}
          onCoordsUpdate={(coords) => {
            setUserCoords(coords);
            saveUserCoords(coords);
          }}
        />

        <div className="dashboard-grid">
          {/* Estimated crossing status and community reports */}
          <CrossingStatusHero
            trains={data.trains || []}
            crossingId={crossingId}
            user={user}
            predictionCycleId={data.predictionCycleId}
            predictedState={data.predictedState}
            dataComplete={data.dataComplete}
            dataWarning={data.dataWarning}
            freshness={data.freshness}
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

          {/* Train timeline */}
          <ChronoStream
            trains={data.trains || []}
            closures={data.closures || []}
          />
        </div>

        {/* Strong-history peak-hour insights (stays hidden until >= 7 days & >= 20 closures) */}
        <PeakHoursCard crossingId={crossingId} />

        {/* Public commuter feed */}
        <CommuterFlash
          crossingId={crossingId}
          crossingName={activeCrossing.name}
          gateNumber={activeCrossing.gateNumber}
          user={user}
        />

        {/* First-time live spotlight tutorial (also replayable via ? button) */}
        <SpotlightTour open={tourOpen} onClose={() => setTourOpen(false)} />
      </div>
    </main>
  );
}

export default App;
