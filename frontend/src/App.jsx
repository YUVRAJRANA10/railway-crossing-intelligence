import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";

import { auth } from "./firebase.js";

import CommuterFlash from "./components/CommuterFlash.jsx";
import CrossSenseHeader from "./components/CrossSenseHeader.jsx";
import CrossingStatusHero from "./components/CrossingStatusHero.jsx";
import ChronoStream from "./components/ChronoStream.jsx";
import CrossingMapButton from "./components/CrossingMapButton.jsx";
import CrossingPicker from "./components/CrossingPicker.jsx";
import PeakHoursCard from "./components/PeakHoursCard.jsx";
import SpotlightTour, { hasCompletedTour } from "./components/SpotlightTour.jsx";
import { useLanguage } from "./i18n/LanguageContext.jsx";

import {
  getCrossings,
  getCrossingStatus,
} from "./services/crossingApi.js";

import "./App.css";

function App() {
  const { t } = useLanguage();

  // Authentication state
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  // Onboarding spotlight tour state
  const [tourOpen, setTourOpen] = useState(false);

  // Crossing state
  const [crossings, setCrossings] = useState([]);
  const [selectedCrossingId, setSelectedCrossingId] = useState("");

  // Crossing status state
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const hasStatus = useRef(false);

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

  // Load available crossings from MongoDB.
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

        setSelectedCrossingId((currentId) => {
          const stillExists = crossingList.some(
            (crossing) => crossing._id === currentId
          );
          if (stillExists) return currentId;

          // 1. Check shareable URL deep link (/c/<slug>)
          const match = window.location.pathname.match(/^\/c\/([^/]+)\/?$/i);
          if (match) {
            const urlSlug = decodeURIComponent(match[1]).toLowerCase();
            const bySlug = crossingList.find(
              (crossing) => crossing.slug?.toLowerCase() === urlSlug
            );
            if (bySlug) return bySlug._id;
          }

          // 2. Restore last-visited crossing from localStorage
          try {
            const savedId = window.localStorage.getItem("crosssense_last_crossing_id");
            if (savedId && crossingList.some((c) => c._id === savedId)) {
              return savedId;
            }
          } catch {
            // Ignore storage errors.
          }

          // 3. Default to first active crossing
          return crossingList[0]._id;
        });
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to load railway crossings.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadCrossings();

    return () => {
      cancelled = true;
    };
  }, []);

  // Refresh status periodically. RailRadar responses remain served from the
  // backend's existing 15-minute cache, so this does not raise provider usage.
  useEffect(() => {
    if (!selectedCrossingId) {
      return;
    }

    let cancelled = false;

    async function loadCrossingStatus() {
      try {
        const response = await getCrossingStatus(selectedCrossingId);
        if (!cancelled) {
          setData(response);
          setError(null);
          hasStatus.current = true;
        }
      } catch (err) {
        if (!cancelled && !hasStatus.current) {
          setError(err.message || "Failed to load crossing status.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadCrossingStatus();
    const refreshTimer = window.setInterval(loadCrossingStatus, 60_000);

    return () => {
      cancelled = true;
      window.clearInterval(refreshTimer);
    };
  }, [selectedCrossingId]);

  // Auto-launch the live spotlight tour once for first-time visitors (signed-in or anonymous).
  useEffect(() => {
    if (!authReady || loading || error || !data?.crossing) return;
    if (hasCompletedTour()) return;

    const timer = window.setTimeout(() => setTourOpen(true), 450);
    return () => window.clearTimeout(timer);
  }, [authReady, loading, error, data?.crossing]);

  // Wait until Firebase restores the user's session.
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

  // Show the dashboard loading state.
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

  // Show connection errors.
  if (error) {
    return (
      <main className="app-shell">
        <div className="error-screen">
          <div className="error-icon">!</div>

          <h1>{t.connectionErrorTitle}</h1>

          <p>{error}</p>

          <button
            type="button"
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

  // Use the database ID consistently for reports and messages.
  const crossingId = activeCrossing._id || activeCrossing.id;

  return (
    <main className="app-shell">
      <div className="dashboard">
        {/* Header with Google sign-in / user account */}
        <CrossSenseHeader user={user} onStartTour={() => setTourOpen(true)} />

        {/* Current crossing information */}
        <div className="location-label">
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
          <CrossingMapButton
            crossing={activeCrossing}
            stationCode={data.station?.code}
          />
        </div>

        {/* Searchable crossing picker (Nearest to me + District filters + Search) */}
        <CrossingPicker
          crossings={crossings}
          selectedCrossingId={selectedCrossingId}
          onSelect={(crossing) => {
            setSelectedCrossingId(crossing._id);
            try {
              window.localStorage.setItem("crosssense_last_crossing_id", crossing._id);
            } catch {
              // Ignore storage errors.
            }
            if (crossing.slug) {
              window.history.replaceState(null, "", `/c/${crossing.slug}`);
            }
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
