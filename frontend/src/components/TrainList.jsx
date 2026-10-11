import TrainCard from "./TrainCard";

function TrainList({ trains }) {
  return (
    <div>
      <h2>Trains</h2>

      {trains.map((train) => (
        <TrainCard
          key={train.train}
          train={train}
        />
      ))}
    </div>
  );
}

export default TrainList;