import { useEffect, useState } from "react";

function CrossingStatusHero({ trains }) {
  const [now, setNow] = useState(new Date());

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

  const handleReport = (type) => {
    setReports((current) => ({
      ...current,
      [type]: current[type] + 1,
    }));
  };

  const getCrossingStatus = () => {
    if (!trains || trains.length === 0) {
      return {
        type: "clear",
        label: "NO ACTIVE CLOSURE",
        value: "OPEN",
        description:
          "No estimated crossing closure in the next 2 hours.",
      };
    }

    /*
     * Check whether the current time is inside
     * any estimated closure window.
     */
    const activeClosure = trains.find((train) => {
      if (!train.closure) {
        return false;
      }

      const start = new Date(train.closure.start);
      const end = new Date(train.closure.end);

      return now >= start && now <= end;
    });

    /*
     * Estimated closed state
     */
    if (activeClosure) {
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
      };
    }

    /*
     * Check the next upcoming train.
     */
    const nextTrain = trains[0];

    if (
      nextTrain?.crossing?.crossing?.scheduledArrival
    ) {
      const arrival = new Date(
        nextTrain.crossing.crossing.scheduledArrival
      );

      const minutesUntil = Math.floor(
        (arrival - now) / 60000
      );

      /*
       * If the next train is within 10 minutes,
       * show the closing-soon state.
       */
      if (
        minutesUntil <= 10 &&
        minutesUntil >= 0
      ) {
        return {
          type: "closing",
          label: "CLOSING SOON",
          value: `${Math.max(minutesUntil, 0)} MIN`,
          description:
            `Train ${nextTrain.train} is approaching the crossing.`,
        };
      }
    }

    /*
     * No active estimated closure.
     */
    return {
      type: "clear",
      label: "CLEAR",
      value: "OPEN",
      description:
        "No active estimated closure at this moment.",
    };
  };

  const status = getCrossingStatus();

  const nextTrain = trains?.[0];

  return (
    <section className={`status-hero ${status.type}`}>

      {/* =========================
          STATUS HEADER
          ========================= */}

      <div className="status-top-row">
        <span>SYSTEM STATUS</span>

        <span className="status-label">
          <span className="status-indicator"></span>

          {status.label}
        </span>
      </div>


      {/* =========================
          STATUS DIAL
          ========================= */}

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

          <div className="dial-value">
            {status.value}
          </div>

          {nextTrain && (
            <div className="next-train-pill">
              🚆 TRAIN {nextTrain.train}
            </div>
          )}

        </div>
      </div>


      {/* =========================
          STATUS DESCRIPTION
          ========================= */}

      <p className="status-description">
        {status.description}
      </p>


      {/* =========================
          CROWD REPORT BUTTONS
          ========================= */}

      <div className="verification-row">

        <button
          className="verify-button positive"
          onClick={() => handleReport("down")}
        >
          👍 Gate Down
        </button>

        <button
          className="verify-button negative"
          onClick={() => handleReport("open")}
        >
          👎 Gate Open
        </button>

      </div>


      {/* =========================
          CROWD REPORT SUMMARY
          ========================= */}

      <div className="crowd-summary">

        <div className="crowd-title">
          COMMUTER REPORTS
        </div>

        <div className="crowd-counts">

          <span>
            👍 {reports.down} Gate Down
          </span>

          <span>
            👎 {reports.open} Gate Open
          </span>

        </div>

      </div>


      {/* =========================
          DATA DISCLAIMER
          ========================= */}

      <div className="status-footnote">
        <span>●</span>

        Prediction based on live railway movement data
      </div>

    </section>
  );
}

export default CrossingStatusHero;