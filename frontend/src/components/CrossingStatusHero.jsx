import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

import {
  getGateReports,
  submitGateReport,
  removeGateReport,
} from "../services/crossingApi.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

const SOCKET_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function formatShortTime(dateValue) {
  return new Date(dateValue).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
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

function TrainChipIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="3" width="14" height="14" rx="3" stroke="currentColor" strokeWidth="2" />
      <path d="M5 11h14M8 21l2-4m6 4-2-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="9" cy="14" r="1" fill="currentColor" />
      <circle cx="15" cy="14" r="1" fill="currentColor" />
    </svg>
  );
}

function GateDownIcon({ selected }) {
  if (selected) {
    return (
      <svg className="vote-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" fill="currentColor" />
        <path d="m8.2 12.2 2.5 2.5 5.1-5.2" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg className="vote-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path d="m5.8 5.8 12.4 12.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function GateOpenIcon({ selected }) {
  if (selected) {
    return (
      <svg className="vote-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" fill="currentColor" />
        <path d="m8.2 12.2 2.5 2.5 5.1-5.2" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg className="vote-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M8 11V7a4 4 0 0 1 7.6-1.7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5 2.8 20h18.4L12 3.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12 9.5v4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="17" r="1.1" fill="currentColor" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
      <path d="M12 7.5V12l3 2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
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
  onStatusToneChange,
}) {
  const { t } = useLanguage();
  const [now, setNow] = useState(new Date());
  const [myReport, setMyReport] = useState(null);
  const [discrepancy, setDiscrepancy] = useState(null);
  const [reports, setReports] = useState({ down: 0, open: 0 });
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

  // Load initial report counts + subscribe to live Socket.IO updates (no polling).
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
        sideLabel: null,
        sideValue: null,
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
      const remainingSeconds = Math.max(0, Math.floor((latestEnd - now) / 1000));
      const minutes = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
      const seconds = String(remainingSeconds % 60).padStart(2, "0");
      const trainLabels = activeTrains.map((tItem) => tItem.train).join(", ");

      return {
        type: "closed",
        label: t.estimatedClosed,
        value: `${minutes}:${seconds}`,
        sideLabel: t.estReopenLabel,
        sideValue: formatShortTime(latestEnd),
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

    const windowLabel =
      nextTrain?.closure?.start && nextTrain?.closure?.end
        ? `${formatShortTime(nextTrain.closure.start)}–${formatShortTime(nextTrain.closure.end)}`
        : null;

    if (nextArrival) {
      const arrival = new Date(nextArrival);
      const minutesUntil = Math.floor((arrival - now) / 60000);

      if (minutesUntil <= 12 && minutesUntil >= 0) {
        return {
          type: "closing",
          label: t.closingSoon,
          value: `${String(minutesUntil).padStart(2, "0")} ${t.minUnit}`,
          sideLabel: t.estClosureWindowLabel,
          sideValue: windowLabel,
          description: t.descApproaching(nextTrain.train),
        };
      }

      return {
        type: "clear",
        label: t.clearLabel,
        value: t.openValue,
        sideLabel: windowLabel ? t.estClosureWindowLabel : null,
        sideValue: windowLabel,
        description: t.descClearWithNext(
          nextTrain.train,
          formatShortTime(arrival)
        ),
      };
    }

    return {
      type: "clear",
      label: t.clearLabel,
      value: t.openValue,
      sideLabel: windowLabel ? t.estClosureWindowLabel : null,
      sideValue: windowLabel,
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
        sideLabel: null,
        sideValue: null,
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

  useEffect(() => {
    onStatusToneChange?.(status.type);
  }, [status.type, onStatusToneChange]);

  const nextTrain = trains?.[0];

  const discrepancyText = discrepancy
    ? discrepancy.type === "COMMUNITY_REPORTS_CLOSED"
      ? t.discrepancyDownMsg
      : discrepancy.type === "COMMUNITY_REPORTS_OPEN"
      ? t.discrepancyOpenMsg
      : discrepancy.message
    : null;

  const ageLabel = formatDataAge(freshness?.lastUpdatedAt, now, t);
  const freshnessText =
    freshness?.isStale && ageLabel
      ? t.staleFootnote(ageLabel)
      : ageLabel && freshness?.budgetMode
      ? t.budgetFootnote(ageLabel)
      : ageLabel
      ? t.freshFootnote(ageLabel)
      : t.defaultFootnote;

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
        <span className="status-pill">
          <span className="status-pill-dot" />
          <span>{status.label}</span>
        </span>

        {nextTrain && (
          <span className="next-train-chip">
            <TrainChipIcon />
            <span>
              {t.trainPrefix} {nextTrain.train}
            </span>
          </span>
        )}
      </div>

      <div className="hero-main-row">
        <div className="hero-value">{status.value}</div>

        {status.sideLabel && status.sideValue && (
          <div className="hero-window-box">
            <div className="hero-window-label">{status.sideLabel}</div>
            <div className="hero-window-value">{status.sideValue}</div>
          </div>
        )}
      </div>

      <p className="status-description">{status.description}</p>

      <div className={`status-freshness ${freshness?.isStale ? "stale" : ""}`}>
        <ClockIcon />
        <span>{freshnessText}</span>
      </div>

      {!dataComplete && (
        <div className="report-discrepancy" role="status">
          <span className="report-discrepancy-icon">
            <WarningIcon />
          </span>
          <span>{dataWarning || t.bannerIncompleteDefault}</span>
        </div>
      )}

      <div className="verification-row" data-tour="vote-buttons">
        <button
          type="button"
          className={`verify-button down ${myReport === "down" ? "selected" : ""}`}
          onClick={() => handleReport("down")}
          disabled={reportLoading}
          aria-pressed={myReport === "down"}
        >
          <GateDownIcon selected={myReport === "down"} />
          <span>{myReport === "down" ? t.reportedGateDown : t.gateDown}</span>
        </button>

        <button
          type="button"
          className={`verify-button open ${myReport === "open" ? "selected" : ""}`}
          onClick={() => handleReport("open")}
          disabled={reportLoading}
          aria-pressed={myReport === "open"}
        >
          <GateOpenIcon selected={myReport === "open"} />
          <span>{myReport === "open" ? t.reportedGateOpen : t.gateOpen}</span>
        </button>
      </div>

      {discrepancyText && (
        <div className="report-discrepancy" role="alert">
          <span className="report-discrepancy-icon">
            <WarningIcon />
          </span>
          <span>
            {discrepancyText} {t.discrepancySuffix}
          </span>
        </div>
      )}

      <div className="crowd-strip">
        <span className="crowd-strip-label">{t.commuterReportsHelp}</span>
        <div className="crowd-strip-counts">
          <span className="count-down">
            {reports.down} {t.shortDown}
          </span>
          <span className="count-sep">•</span>
          <span className="count-open">
            {reports.open} {t.shortOpen}
          </span>
        </div>
      </div>

      {myReport && user && (
        <div className="my-report-note">{t.reportSavedNote}</div>
      )}

      {!user && <div className="my-report-note">{t.signInToReport}</div>}

      {reportLoading && (
        <div className="my-report-note">{t.savingReport}</div>
      )}

      {reportError && (
        <div className="my-report-note error" role="alert">
          {reportError}
        </div>
      )}
    </section>
  );
}

export default CrossingStatusHero;
