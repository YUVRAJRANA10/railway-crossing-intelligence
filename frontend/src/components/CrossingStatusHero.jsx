import { useEffect, useState } from "react";

function CrossingStatusHero({ trains }) {
  const [now, setNow] = useState(new Date());

  const [myReport, setMyReport] = useState(null);

  const [reports, setReports] = useState({
    down: 0,
    open: 0,
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const getCrossingStatus = () => {
    if (!trains || trains.length === 0) {
      return {
        type: "clear",
        label: "NO ACTIVE CLOSURE",
        value: "OPEN",
        description:
          "No estimated crossing closure in the next 2 hours.",
        windowKey: "no-upcoming-closure",
      };
    }

    const activeClosure = trains.find((train) => {
      if (!train.closure) {
        return false;
      }

      const start = new Date(train.closure.start);
      const end = new Date(train.closure.end);

      return now >= start && now <= end;
    });

    if (activeClosure) {
      const start = new Date(activeClosure.closure.start);
      const end = new Date(activeClosure.closure.end);

      const remainingSeconds = Math.max(
        0,
        Math.floor((end - now) / 1000)
      );

      const minutes = String(
        Math.floor(remainingSeconds / 60)
      ).padStart(2, "0");

      const seconds = String(
        remainingSeconds % 60
      ).padStart(2, "0");

      return {
        type: "closed",
        label: "ESTIMATED CLOSED",
        value: `${minutes}:${seconds}`,
        description:
          `Based on the estimated closure window for train ${activeClosure.train}.`,
        windowKey: `${start.getTime()}-${end.getTime()}`,
      };
    }

    const nextTrain = trains[0];

    if (nextTrain?.crossing?.crossing?.scheduledArrival) {
      const arrival = new Date(
        nextTrain.crossing.crossing.scheduledArrival
      );

      const minutesUntil = Math.floor(
        (arrival - now) / 60000
      );

      if (minutesUntil <= 10 && minutesUntil >= 0) {
        const closureStart = nextTrain.closure?.start
          ? new Date(nextTrain.closure.start)
          : null;

        const closureEnd = nextTrain.closure?.end
          ? new Date(nextTrain.closure.end)
          : null;

        return {
          type: "closing",
          label: "CLOSING SOON",
          value: `${Math.max(minutesUntil, 0)} MIN`,
          description:
            `Train ${nextTrain.train} is approaching the crossing.`,
          windowKey:
            closureStart && closureEnd
              ? `${closureStart.getTime()}-${closureEnd.getTime()}`
              : `train-${nextTrain.train}`,
        };
      }
    }

    return {
      type: "clear",
      label: "CLEAR",
      value: "OPEN",
      description:
        "No active estimated closure at this moment.",
      windowKey: "no-active-closure",
    };
  };

  const status = getCrossingStatus();
  const nextTrain = trains?.[0];

  const [reportingWindow, setReportingWindow] = useState(
    status.windowKey
  );

  useEffect(() => {
    if (reportingWindow === status.windowKey) {
      return;
    }

    setReportingWindow(status.windowKey);
    setMyReport(null);
    setReports({
      down: 0,
      open: 0,
    });
  }, [reportingWindow, status.windowKey]);

  const handleReport = (type) => {
    if (myReport === type) {
      setReports((current) => ({
        ...current,
        [type]: Math.max(0, current[type] - 1),
      }));

      setMyReport(null);
      return;
    }

    setReports((current) => {
      const updated = { ...current };

      if (myReport) {
        updated[myReport] = Math.max(
          0,
          updated[myReport] - 1
        );
      }

      updated[type] += 1;

      return updated;
    });

    setMyReport(type);
  };

  return (
    <section className={`status-hero ${status.type}`}>
      <div className="status-top-row">
        <span>SYSTEM STATUS</span>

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

      <p className="status-description">
        {status.description}
      </p>

      <div className="verification-row">
        <button
          className={`verify-button positive ${
            myReport === "down" ? "selected" : ""
          }`}
          onClick={() => handleReport("down")}
          aria-pressed={myReport === "down"}
        >
          👍 {myReport === "down" ? "Reported Gate Down ✓" : "Gate Down"}
        </button>

        <button
          className={`verify-button negative ${
            myReport === "open" ? "selected" : ""
          }`}
          onClick={() => handleReport("open")}
          aria-pressed={myReport === "open"}
        >
          👎 {myReport === "open" ? "Reported Gate Open ✓" : "Gate Open"}
        </button>
      </div>

      <div className="crowd-summary">
        <div className="crowd-title">
          COMMUTER REPORTS
        </div>

        <div className="crowd-counts">
          <span>👍 {reports.down} Gate Down</span>
          <span>👎 {reports.open} Gate Open</span>
        </div>

        {myReport && (
          <div className="my-report-note">
            Your report is selected. Tap again to remove it.
          </div>
        )}
      </div>

      <div className="status-footnote">
        <span>●</span>
        Prediction based on live railway movement data
      </div>
    </section>
  );
}

export default CrossingStatusHero;