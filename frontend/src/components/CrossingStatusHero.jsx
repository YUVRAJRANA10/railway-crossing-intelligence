import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

import {
  getGateReports,
  submitGateReport,
  removeGateReport,
} from "../services/crossingApi.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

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

function formatDataAge(lastUpdatedAt, now, t) {
  if (!lastUpdatedAt) return null;
  const updatedMs = new Date(lastUpdatedAt).getTime();
  if (isNaN(updatedMs)) return null;
  const diffMinutes = Math.max(0, Math.floor((now.getTime() - updatedMs) / 60000));
  if (diffMinutes < 1) return t.updatedJustNow;
  if (diffMinutes === 1) return t.updatedOneMin;
  return t.updatedMinsAgo(diffMinutes);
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
  const { t } = useLanguage();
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
        setDiscrepancy(
          response.hasDiscrepancy
            ? {
                type: response.discrepancyType,
                message: response.discrepancyMessage,
              }
            : null
        );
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
      setDiscrepancy(
        payload.hasDiscrepancy
          ? {
              type: payload.discrepancyType,
              message: payload.discrepancyMessage,
            }
          : null
      );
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
        label: t.noActiveClosure,
        value: t.openValue,
        description: t.descNoClosure2h,
      };
    }

    const activeTrains = trains.filter((train) => {
      if (!train.closure) return false;

      const start = new Date(train.closure.start);
      const end = new Date(train.closure.end);

      return now >= start && now <= end;
    });

    if (activeTrains.length > 0) {
      const latestEnd = new Date(
        Math.max(...activeTrains.map((tItem) => new Date(tItem.closure.end).getTime()))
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

      const trainLabels = activeTrains.map((tItem) => tItem.train).join(", ");

      return {
        type: "closed",
        label: t.estimatedClosed,
        value: `${minutes}:${seconds}`,
        description:
          activeTrains.length > 1
            ? t.descMultiClosure(activeTrains.length, trainLabels)
            : t.descSingleClosure(activeTrains[0].train),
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

      if (minutesUntil <= 12 && minutesUntil >= 0) {
        return {
          type: "closing",
          label: t.closingSoon,
          value: `${minutesUntil} ${t.minUnit}`,
          description: t.descApproaching(nextTrain.train),
        };
      }
    }

    return {
      type: "clear",
      label: t.clearLabel,
      value: t.openValue,
      description: t.descClearNow,
    };
  };

  const calculatedStatus = getCrossingStatus();
  const status = !dataComplete
    ? {
        type: predictedState === "CLOSED" ? "closed" : "clear",
        label:
          predictedState === "CLOSED"
            ? t.lastConfirmedClosed
            : t.lastConfirmedOpen,
        value:
          predictedState === "CLOSED"
            ? t.closedValue
            : predictedState === "OPEN"
            ? t.openValue
            : t.unknownValue,
        description: dataWarning || t.descIncompleteFallback,
      }
    : predictedState === "CLOSED" && calculatedStatus.type !== "closed"
    ? {
        ...calculatedStatus,
        type: "closed",
        label: t.estimatedClosed,
        value: t.closedValue,
      }
    : calculatedStatus;
  const nextTrain = trains?.[0];

  const discrepancyText = discrepancy
    ? discrepancy.type === "COMMUNITY_REPORTS_CLOSED"
      ? t.discrepancyDownMsg
      : discrepancy.type === "COMMUNITY_REPORTS_OPEN"
      ? t.discrepancyOpenMsg
      : discrepancy.message
    : null;

  async function handleReport(type) {
    if (!user) {
      setReportError(t.signInToSubmitReport);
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
      setDiscrepancy(
        response.hasDiscrepancy
          ? {
              type: response.discrepancyType,
              message: response.discrepancyMessage,
            }
          : null
      );
    } catch (error) {
      setReportError(error.message);
    } finally {
      setReportLoading(false);
    }
  }

  return (
    <section className={`status-hero ${status.type}`} data-tour="status-hero">
      <div className="status-top-row">
        <span>{t.crossingStatus}</span>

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
              ? t.estRemaining
              : status.type === "closing"
              ? t.nextTrainCaption
              : t.currentStatusCaption}
          </span>

          <div className="dial-value">{status.value}</div>

          {nextTrain && (
            <div className="next-train-pill">
              🚆 {t.trainPrefix} {nextTrain.train}
            </div>
          )}
        </div>
      </div>

      <p className="status-description">{status.description}</p>

      {!dataComplete && (
        <div className="report-discrepancy" role="status">
          {dataWarning || t.bannerIncompleteDefault}
        </div>
      )}

      <div className="verification-row" data-tour="vote-buttons">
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
          <span>{myReport === "down" ? t.reportedGateDown : t.gateDown}</span>
          {myReport === "down" && (
            <span className="vote-check" aria-label="Selected">
              ✓
            </span>
          )}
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
          <span>{myReport === "open" ? t.reportedGateOpen : t.gateOpen}</span>
          {myReport === "open" && (
            <span className="vote-check" aria-label="Selected">
              ✓
            </span>
          )}
        </button>
      </div>

      <div className="crowd-summary">
        <div className="crowd-title">{t.commuterReportsTitle}</div>
        <div className="crowd-help">{t.commuterReportsHelp}</div>

        <div className="crowd-counts">
          <span>
            <VoteIcon direction="down" /> {reports.down} {t.gateDown}
          </span>
          <span>
            <VoteIcon direction="up" /> {reports.open} {t.gateOpen}
          </span>
        </div>

        {discrepancyText && (
          <div className="report-discrepancy" role="alert">
            {discrepancyText} {t.discrepancySuffix}
          </div>
        )}

        {myReport && user && (
          <div className="my-report-note">{t.reportSavedNote}</div>
        )}

        {!user && <div className="my-report-note">{t.signInToReport}</div>}

        {reportLoading && (
          <div className="my-report-note">{t.savingReport}</div>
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
          const ageLabel = formatDataAge(freshness?.lastUpdatedAt, now, t);
          if (freshness?.isStale && ageLabel) {
            return t.staleFootnote(ageLabel);
          }
          if (ageLabel && freshness?.budgetMode) {
            return t.budgetFootnote(ageLabel);
          }
          if (ageLabel) {
            return t.freshFootnote(ageLabel);
          }
          return t.defaultFootnote;
        })()}
      </div>
    </section>
  );
}

export default CrossingStatusHero;
