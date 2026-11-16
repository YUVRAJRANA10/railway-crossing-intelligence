function formatDateTime(date) {
  return new Date(date).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function TrainCard({ train }) {
  return (
    <div className="train-card">

      <h3>
        {train.train} - {train.name}
      </h3>

      <p>
        Status: {train.status}
      </p>

      <p>
        Crossing:
        {train.crossing?.affectsCrossing
          ? " 🚨 Affects crossing"
          : " ✅ Does not affect crossing"}
      </p>

      {(train.estimatedArrival ||
        train.crossing?.crossing?.estimatedArrival ||
        train.crossing?.crossing?.scheduledArrival) && (
        <p>
          🚆 Expected at crossing:{" "}
          {formatDateTime(
            train.estimatedArrival ||
              train.crossing?.crossing?.estimatedArrival ||
              train.crossing?.crossing?.scheduledArrival
          )}
        </p>
      )}

      {train.closure && (
        <div className="closure">

          <h4>🚧 Gate Closure</h4>

          <p>
            From: {formatDateTime(train.closure.start)}
          </p>

          <p>
            Until: {formatDateTime(train.closure.end)}
          </p>

        </div>
      )}

    </div>
  );
}

export default TrainCard;