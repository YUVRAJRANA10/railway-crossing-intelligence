import { useEffect, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext.jsx";

function formatShortTime(dateValue) {
  return new Date(dateValue).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getContinuousClosureBlocks(trains = [], closures = []) {
  if (!Array.isArray(trains) || trains.length < 2 || !Array.isArray(closures)) {
    return [];
  }

  return closures
    .map((block) => {
      const startMs = new Date(block.start).getTime();
      const endMs = new Date(block.end).getTime();
      if (isNaN(startMs) || isNaN(endMs)) return null;

      const overlappingTrains = trains.filter((train) => {
        if (!train?.closure) return false;
        const tStart = new Date(train.closure.start).getTime();
        const tEnd = new Date(train.closure.end).getTime();
        return tStart <= endMs && tEnd >= startMs;
      });

      if (overlappingTrains.length < 2) return null;

      const durationMinutes = Math.max(1, Math.round((endMs - startMs) / 60000));
      return {
        start: block.start,
        end: block.end,
        count: overlappingTrains.length,
        durationMinutes,
        trainNumbers: overlappingTrains.map((t) => t.train),
      };
    })
    .filter(Boolean);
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

function ChronoStream({ trains, closures = [] }) {
  const { t } = useLanguage();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  if (!trains || trains.length === 0) {
    return (
      <section className="chrono-stream" data-tour="chrono-stream">
        <div className="section-header">
          <h2 className="section-title">{t.upcomingTrains}</h2>
          <span className="section-meta">{t.nextTwoHours}</span>
        </div>

        <div className="empty-stream">{t.emptyStream}</div>
      </section>
    );
  }

  const continuousBlocks = getContinuousClosureBlocks(trains, closures);

  return (
    <section className="chrono-stream" data-tour="chrono-stream">
      <div className="section-header">
        <h2 className="section-title">{t.upcomingTrains}</h2>
        <span className="section-meta">{t.trainCountLabel(trains.length)}</span>
      </div>

      {continuousBlocks.length > 0 && (
        <div className="continuous-closures">
          {continuousBlocks.map((block, idx) => (
            <div
              className="continuous-closure-banner"
              key={`${block.start}-${block.end}-${idx}`}
              role="status"
            >
              <span className="continuous-closure-icon">
                <WarningIcon />
              </span>
              <div>
                <div className="continuous-closure-title">
                  {t.continuousTitle(block.count)}
                </div>
                <div className="continuous-closure-meta">
                  {t.continuousMeta(
                    formatShortTime(block.start),
                    formatShortTime(block.end),
                    block.durationMinutes,
                    block.trainNumbers.join(", ")
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="timeline">
        {trains.map((item, index) => {
          const crossing = item.crossing?.crossing;

          const rawArrival =
            item.estimatedArrival ||
            crossing?.estimatedArrival ||
            crossing?.scheduledArrival;

          const arrival = rawArrival ? new Date(rawArrival) : null;
          const closureStart = item.closure?.start
            ? new Date(item.closure.start)
            : null;
          const closureEnd = item.closure?.end ? new Date(item.closure.end) : null;

          const isActiveWindow =
            closureStart &&
            closureEnd &&
            nowMs >= closureStart.getTime() &&
            nowMs <= closureEnd.getTime();

          const minsUntil = arrival
            ? Math.round((arrival.getTime() - nowMs) / 60000)
            : null;

          const relText = isActiveWindow
            ? t.activeNowLabel
            : minsUntil != null && minsUntil > 0
            ? t.inMinutesShort(minsUntil)
            : null;

          const time = arrival ? formatShortTime(arrival) : "N/A";
          const closure =
            closureStart && closureEnd
              ? `${formatShortTime(closureStart)}–${formatShortTime(closureEnd)}`
              : t.unavailable;

          const isLast = index === trains.length - 1;
          const statusUpper = item.status?.toUpperCase() || "";
          const showRunningBadge =
            statusUpper === "RUNNING" || statusUpper === "APPROACHING";

          return (
            <div className="timeline-item" key={`${item.train}-${index}`}>
              <div className="timeline-time-col">
                <div className="timeline-time">{time}</div>
                {relText && (
                  <div
                    className={`timeline-rel ${
                      isActiveWindow ? "active" : index === 0 ? "soon" : ""
                    }`}
                  >
                    {relText}
                  </div>
                )}
              </div>

              <div className="timeline-rail-col" aria-hidden="true">
                <span
                  className={`timeline-dot ${
                    isActiveWindow ? "active" : index === 0 ? "next" : ""
                  }`}
                />
                {!isLast && <span className="timeline-stem" />}
              </div>

              <div className="timeline-content">
                <div className="timeline-badges">
                  {index === 0 ? (
                    <span
                      className={`train-badge ${
                        isActiveWindow ? "active" : "next"
                      }`}
                    >
                      {t.nextApproach}
                    </span>
                  ) : (
                    <span className="train-badge">{t.upcomingBadge}</span>
                  )}
                  {statusUpper &&
                    !(index > 0 && statusUpper === "UPCOMING") && (
                      <span
                        className={`train-badge ${
                          showRunningBadge ? "running" : ""
                        }`}
                      >
                        {statusUpper}
                      </span>
                    )}
                </div>

                <div className="train-name">
                  {item.train} • {item.name}
                </div>

                <div className="train-meta">
                  {t.estimatedClosureLabel}: {closure} (-6m/+3m)
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default ChronoStream;
