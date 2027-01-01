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

function ChronoStream({ trains, closures = [] }) {
  const { t } = useLanguage();

  if (!trains || trains.length === 0) {
    return (
      <section className="chrono-stream" data-tour="chrono-stream">
        <div className="section-header">
          <div className="section-title">
            <span className="section-icon">⌁</span>
            <span>{t.upcomingTrains}</span>
          </div>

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
        <div className="section-title">
          <span className="section-icon">⌁</span>
          <span>{t.upcomingTrains}</span>
        </div>

        <span className="section-meta">{t.nextTwoHours}</span>
      </div>

      {continuousBlocks.length > 0 && (
        <div className="continuous-closures">
          {continuousBlocks.map((block, idx) => (
            <div
              className="continuous-closure-banner"
              key={`${block.start}-${block.end}-${idx}`}
              role="status"
            >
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

          const closureEnd = item.closure?.end
            ? new Date(item.closure.end)
            : null;

          const time = arrival ? formatShortTime(arrival) : "N/A";

          const closure =
            closureStart && closureEnd
              ? `${formatShortTime(closureStart)} → ${formatShortTime(closureEnd)}`
              : t.unavailable;

          return (
            <div className="timeline-item" key={`${item.train}-${index}`}>
              <div className="timeline-node">
                <span
                  className={
                    index === 0 ? "timeline-dot active" : "timeline-dot"
                  }
                ></span>
              </div>

              <div className="timeline-content">
                <div className="timeline-top">
                  <span className="train-time">{time}</span>

                  {index === 0 ? (
                    <span className="train-badge next">{t.nextApproach}</span>
                  ) : (
                    <span className="train-badge">{t.upcomingBadge}</span>
                  )}
                </div>

                <div className="train-name">
                  {item.train} • {item.name}
                </div>

                <div className="train-meta">
                  {item.status?.toUpperCase() || "UNKNOWN"}
                  {" • "}
                  {t.estimatedClosureLabel} {closure}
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
