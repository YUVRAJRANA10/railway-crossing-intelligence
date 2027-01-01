import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

import {
  getGateReports,
  submitGateReport,
  removeGateReport,
} from "../services/crossingApi.js";

const SOCKET_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function VoteIcon({ direction }) {
  const path = direction === "down"
    ? "M7 10v10m0-10 4-7a2 2 0 0 1 2 2l-1 5h6a2 2 0 0 1 2 2l-2 7a2 2 0 0 1-2 1H9a2 2 0 0 1-2-2m0-8H4v10h3"
    : "M7 14V4m0 10-4 7a2 2 0 0 0 2 2l-1-5h6a2 2 0 0 0 2-2l-2-7a2 2 0 0 0-2-1H9a2 2 0 0 0-2 2m0 8H4V4h3";

  return (
    <svg className="vote-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={path} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function formatDataAge(lastUpdatedAt, now) {
  if (!lastUpdatedAt) return null;
  const updatedMs = new Date(lastUpdatedAt).getTime();
  if (isNaN(updatedMs)) return null;
  const diffMinutes = Math.max(0, Math.floor((now.getTime() - updatedMs) / 60000));
  if (diffMinutes < 1) return "Updated just now";
  if (diffMinutes === 1) return "Updated 1 min ago";
  return `Updated ${diffMinutes} min ago`;
}

function CrossingStatusHero({
  trains,
  crossingId,
  user,
  predictionCycleId,
  predictedState,
  dataComplete = true,
  dataWarning,
  freshness,
  onCycleChanged,
}) {
  const [now, setNow] = useState(new Date());
  const [myReport, setMyReport] = useState(null);
  const [discrepancy, setDiscrepancy] = useState(null);

  const [reports, setReports] = useState({
    down: 0,
    open: 0,
  });

  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState(null);
  const activeCycleRef = useRef(predictionCycleId);
  const onCycleChangedRef = useRef(onCycleChanged);

  useEffect(() => {
    activeCycleRef.current = predictionCycleId;
  }, [predictionCycleId]);

  useEffect(() => {
    onCycleChangedRef.current = onCycleChanged;
  }, [onCycleChanged]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Load initial report counts + subscribe to live Socket.IO updates (no 30s polling).
  useEffect(() => {
    if (!crossingId) return;

    let cancelled = false;
    let hasConnectedOnce = false;

    async function loadReports() {
      try {
        setReportError(null);

        const response = await getGateReports(crossingId);

        if (cancelled) return;

        setReports(response.reports || { down: 0, open: 0 });
        setMyReport(response.myReport ?? null);
        setDiscrepancy(response.hasDiscrepancy ? response.discrepancyMessage : null);
      } catch (error) {
        if (!cancelled) setReportError(error.message);
      }
    }

    loadReports();

    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
    });

    socket.on("connect", () => {
      socket.emit("crossing:join", crossingId, () => {});
      // On reconnect (not initial connect), resync counts to catch any missed events.
      if (hasConnectedOnce && !cancelled) {
        loadReports();
      }
      hasConnectedOnce = true;
    });

    socket.on("report:updated", (payload) => {
      if (cancelled || !payload) return;
      if (payload.crossingId && String(payload.crossingId) !== String(crossingId)) return;
      if (
        activeCycleRef.current &&
        payload.predictionCycleId &&
        payload.predictionCycleId !== activeCycleRef.current
      ) {
        return;
      }

      setReports(payload.reports || { down: 0, open: 0 });
      setDiscrepancy(payload.hasDiscrepancy ? payload.discrepancyMessage : null);
    });

    socket.on("prediction:cycle_changed", (payload) => {
      if (cancelled || !payload) return;
      if (payload.crossingId && String(payload.crossingId) !== String(crossingId)) return;
      if (
        payload.predictionCycleId &&
        payload.predictionCycleId !== activeCycleRef.current
      ) {
        activeCycleRef.current = payload.predictionCycleId;
        setReports({ down: 0, open: 0 });
        setMyReport(null);
        setDiscrepancy(null);
        onCycleChangedRef.current?.(payload);
      }
    });

    return () => {
      cancelled = true;
      socket.disconnect();
    };
  }, [crossingId, user?.uid, predictionCycleId]);

  const getCrossingStatus = () => {
    if (!trains || trains.length === 0) {
      return {
        type: "clear",
        label: "NO ACTIVE CLOSURE",
        value: "OPEN",
        description:
          "No closure is expected in the next two hours.",
      };
    }

    const activeTrains = trains.filter((train) => {
      if (!train.closure) return false;

      const start = new Date(train.closure.start);
      const end = new Date(train.closure.end);

      return now >= start && now <= end;
    });

    if (activeTrains.length > 0) {
      // Find latest closure end across all currently active overlapping closures
      const latestEnd = new Date(
        Math.max(...activeTrains.map((t) => new Date(t.closure.end).getTime()))
      );

      const remainingSeconds = Math.max(
        0,
        Math.floor((latestEnd - now) / 1000)
      );

      const minutes = String(
        Math.floor(remainingSeconds / 60)
      ).padStart(2, "0");

      const seconds = String(
        remainingSeconds % 60
      ).padStart(2, "0");

      const trainLabels = activeTrains.map((t) => t.train).join(", ");

      return {
        type: "closed",
        label: "ESTIMATED CLOSED",
        value: `${minutes}:${seconds}`,
        description:
          activeTrains.length > 1
            ? `Continuous closure for ${activeTrains.length} overlapping trains (${trainLabels}).`
            : `Based on the estimated closure window for train ${activeTrains[0].train}.`,
      };
    }

    const nextTrain = trains[0];
    const nextArrival =
      nextTrain?.estimatedArrival ||
      nextTrain?.crossing?.crossing?.estimatedArrival ||
      nextTrain?.crossing?.crossing?.scheduledArrival;

    if (nextArrival) {
      const arrival = new Date(nextArrival);

      const minutesUntil = Math.floor(
        (arrival - now) / 60000
      );

      if (minutesUntil <= 10 && minutesUntil >= 0) {
        return {
          type: "closing",
          label: "CLOSING SOON",
          value: `${minutesUntil} MIN`,
          description:
            `Train ${nextTrain.train} is approaching the crossing.`,
        };
      }
    }

    return {
      type: "clear",
      label: "CLEAR",
      value: "OPEN",
      description: "No closure is currently expected.",
    };
  };

  const calculatedStatus = getCrossingStatus();
  const status = !dataComplete
    ? {
        type: predictedState === "CLOSED" ? "closed" : "clear",
        label: predictedState === "CLOSED" ? "LAST CONFIRMED CLOSED" : "LAST CONFIRMED OPEN",
        value: predictedState || "UNKNOWN",
        description: dataWarning || "Live train information is incomplete.",
      }
    : predictedState === "CLOSED" && calculatedStatus.type !== "closed"
    ? { ...calculatedStatus, type: "closed", label: "ESTIMATED CLOSED", value: "CLOSED" }
    : calculatedStatus;
  const nextTrain = trains?.[0];

  async function handleReport(type) {
    if (!user) {
      setReportError("Sign in with Google to submit a gate report.");
      return;
    }

    if (reportLoading) return;

    setReportLoading(true);
    setReportError(null);

    try {
      const response =
        myReport === type
          ? await removeGateReport(crossingId)
          : await submitGateReport(crossingId, type);

      setReports(response.reports || { down: 0, open: 0 });
      setMyReport(response.myReport ?? null);
      setDiscrepancy(response.hasDiscrepancy ? response.discrepancyMessage : null);
    } catch (error) {
      setReportError(error.message);
    } finally {
      setReportLoading(false);
    }
  }

  return (
    <section className={`status-hero ${status.type}`}>
      <div className="status-top-row">
        <span>CROSSING STATUS</span>

        <span className="status-label">
          <span className="status-indicator"></span>
          {status.label}
        </span>
      </div>

      <div className="status-dial">
        <div className="dial-ring dial-ring-outer"></div>
        <div className="dial-ring dial-ring-middle"></div>
        <div className="dial-ring dial-ring-inner"></div>

        <div className="dial-content">
          <span className="dial-caption">
            {status.type === "closed"
              ? "EST. REMAINING"
              : status.type === "closing"
              ? "NEXT TRAIN"
              : "CURRENT STATUS"}
          </span>

          <div className="dial-value">{status.value}</div>

          {nextTrain && (
            <div className="next-train-pill">
              🚆 TRAIN {nextTrain.train}
            </div>
          )}
        </div>
      </div>

      <p className="status-description">{status.description}</p>

      {!dataComplete && (
        <div className="report-discrepancy" role="status">{dataWarning || "Live data is incomplete; showing the last confirmed prediction."}</div>
      )}

      <div className="verification-row">
        <button
          type="button"
          className={`verify-button positive ${
            myReport === "down" ? "selected" : ""
          }`}
          onClick={() => handleReport("down")}
          disabled={reportLoading}
          aria-pressed={myReport === "down"}
        >
          <VoteIcon direction="down" />
          <span>{myReport === "down" ? "Reported Gate Down" : "Gate Down"}</span>
          {myReport === "down" && <span className="vote-check" aria-label="Selected">✓</span>}
        </button>

        <button
          type="button"
          className={`verify-button negative ${
            myReport === "open" ? "selected" : ""
          }`}
          onClick={() => handleReport("open")}
          disabled={reportLoading}
          aria-pressed={myReport === "open"}
        >
          <VoteIcon direction="up" />
          <span>{myReport === "open" ? "Reported Gate Open" : "Gate Open"}</span>
          {myReport === "open" && <span className="vote-check" aria-label="Selected">✓</span>}
        </button>
      </div>

      <div className="crowd-summary">
        <div className="crowd-title">COMMUTER REPORTS</div>

        <div className="crowd-counts">
          <span><VoteIcon direction="down" /> {reports.down} Gate Down</span>
          <span><VoteIcon direction="up" /> {reports.open} Gate Open</span>
        </div>

        {discrepancy && (
          <div className="report-discrepancy" role="alert">
            {discrepancy} Reports in this cycle may reflect a gate state that differs from the railway estimate.
          </div>
        )}

        {myReport && user && (
          <div className="my-report-note">
            Your report is saved. Tap again to remove it.
          </div>
        )}

        {!user && (
          <div className="my-report-note">
            Sign in with Google to report the gate status.
          </div>
        )}

        {reportLoading && (
          <div className="my-report-note">Saving report...</div>
        )}

        {reportError && (
          <div className="my-report-note" role="alert">
            {reportError}
          </div>
        )}
      </div>

      <div className="status-footnote">
        <span className={freshness?.isStale ? "dot-stale" : ""}>●</span>
        {(() => {
          const ageLabel = formatDataAge(freshness?.lastUpdatedAt, now);
          if (freshness?.isStale && ageLabel) {
            return `Showing last known data • ${ageLabel}`;
          }
          if (ageLabel && freshness?.budgetMode) {
            return `${ageLabel} • Quota-saving mode`;
          }
          if (ageLabel) {
            return `Estimate from train data • ${ageLabel}`;
          }
          return "Crossing status is estimated from train movement information";
        })()}
      </div>
    </section>
  );
}

export default CrossingStatusHero;
