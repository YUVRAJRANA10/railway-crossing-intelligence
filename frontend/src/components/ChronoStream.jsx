function ChronoStream({ trains }) {
  if (!trains || trains.length === 0) {
    return (
      <section className="chrono-stream">
        <div className="section-header">
          <div className="section-title">
            <span className="section-icon">⌁</span>
            <span>CHRONO STREAM — 2HR WINDOW</span>
          </div>

          <span className="section-meta">NO TRAINS</span>
        </div>

        <div className="empty-stream">
          No upcoming crossing events detected.
        </div>
      </section>
    );
  }

  return (
    <section className="chrono-stream">
      <div className="section-header">
        <div className="section-title">
          <span className="section-icon">⌁</span>
          <span>CHRONO STREAM — 2HR WINDOW</span>
        </div>

        <span className="section-meta">UPCOMING</span>
      </div>

      <div className="timeline">
        {trains.map((item, index) => {
          const crossing =
            item.crossing?.crossing;

          const arrival =
            crossing?.scheduledArrival
              ? new Date(crossing.scheduledArrival)
              : null;

          const closureStart =
            item.closure?.start
              ? new Date(item.closure.start)
              : null;

          const closureEnd =
            item.closure?.end
              ? new Date(item.closure.end)
              : null;

          const time = arrival
            ? arrival.toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              })
            : "N/A";

          const closure =
            closureStart && closureEnd
              ? `${closureStart.toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })} → ${closureEnd.toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}`
              : "Unavailable";

          return (
            <div
              className="timeline-item"
              key={`${item.train}-${index}`}
            >
              <div className="timeline-node">
                <span
                  className={
                    index === 0
                      ? "timeline-dot active"
                      : "timeline-dot"
                  }
                ></span>
              </div>

              <div className="timeline-content">
                <div className="timeline-top">
                  <span className="train-time">
                    {time}
                  </span>

                  {index === 0 ? (
                    <span className="train-badge next">
                      NEXT APPROACH
                    </span>
                  ) : (
                    <span className="train-badge">
                      UPCOMING
                    </span>
                  )}
                </div>

                <div className="train-name">
                  {item.train} • {item.name}
                </div>

                <div className="train-meta">
                  {item.status?.toUpperCase() || "UNKNOWN"}
                  {" • "}
                  ESTIMATED CLOSURE
                  {" "}
                  {closure}
                </div>
              </div>

              <button
                className="notify-button"
                title="Coming soon"
              >
                🔔
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default ChronoStream;