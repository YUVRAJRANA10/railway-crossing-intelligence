const PredictionCycle = require("../models/PredictionCycle");

/**
 * Retrieve the active prediction cycle for a crossing.
 * Initializes a stable OPEN cycle if none exists.
 */
async function getActiveCycle(crossingId) {
  let cycle = await PredictionCycle.findOne({
    crossingId,
    isActive: true,
  });

  if (!cycle) {
    const cycleId = `cycle_${crossingId}_open_init`;

    cycle = await PredictionCycle.findOneAndUpdate(
      { cycleId },
      {
        $setOnInsert: {
          crossingId,
          cycleId,
          state: "OPEN",
          isActive: true,
        },
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      }
    );
  }

  return cycle;
}

/**
 * Synchronize the prediction cycle with current railway prediction state.
 * Returns { cycle, transitioned: boolean, previousCycleId: string|null }.
 * Stable across normal requests; transitions only when predicted state meaningfully changes.
 */
async function syncPredictionCycle(crossingId, predictionState = {}) {
  const now = predictionState.now ? new Date(predictionState.now) : new Date();
  const activeClosure = predictionState.activeClosure;

  const isClosedNow = Boolean(
    activeClosure &&
      activeClosure.start &&
      activeClosure.end &&
      now >= new Date(activeClosure.start) &&
      now <= new Date(activeClosure.end)
  );

  const targetState = isClosedNow ? "CLOSED" : "OPEN";

  const currentCycle = await getActiveCycle(crossingId);

  // 1. Same state: keep existing cycle stable
  if (currentCycle.state === targetState) {
    if (targetState === "CLOSED" && activeClosure) {
      const newStart = new Date(activeClosure.start);
      const newEnd = new Date(activeClosure.end);

      // Minor ETA extension/adjustment during the same closure event
      if (
        newEnd.getTime() !== currentCycle.closureEnd?.getTime() ||
        newStart.getTime() !== currentCycle.closureStart?.getTime()
      ) {
        currentCycle.closureStart = newStart;
        currentCycle.closureEnd = newEnd;
        if (predictionState.trainNumber) {
          currentCycle.trainNumber = String(predictionState.trainNumber);
        }
        await currentCycle.save();
      }
    }

    return {
      cycle: currentCycle,
      transitioned: false,
      previousCycleId: null,
    };
  }

  // 2. Meaningful transition: OPEN -> CLOSED or CLOSED -> OPEN
  let newCycleId;
  let newCycleData = {
    crossingId,
    state: targetState,
    isActive: true,
  };

  if (targetState === "CLOSED") {
    const startMs = new Date(activeClosure.start).getTime();
    const endMs = new Date(activeClosure.end).getTime();
    newCycleId = `cycle_${crossingId}_closed_${startMs}_${endMs}`;
    newCycleData.cycleId = newCycleId;
    newCycleData.closureStart = new Date(activeClosure.start);
    newCycleData.closureEnd = new Date(activeClosure.end);
    newCycleData.trainNumber = predictionState.trainNumber
      ? String(predictionState.trainNumber)
      : null;
  } else {
    // Transition to OPEN
    const anchorMs = currentCycle.closureEnd
      ? new Date(currentCycle.closureEnd).getTime()
      : now.getTime();
    newCycleId = `cycle_${crossingId}_open_${anchorMs}`;
    newCycleData.cycleId = newCycleId;
    newCycleData.closureStart = null;
    newCycleData.closureEnd = null;
    newCycleData.trainNumber = null;
  }

  // Atomically upsert the new cycle
  const newCycle = await PredictionCycle.findOneAndUpdate(
    { cycleId: newCycleId },
    { $set: newCycleData },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  // Deactivate all other cycles for this crossing
  await PredictionCycle.updateMany(
    {
      crossingId,
      _id: { $ne: newCycle._id },
      isActive: true,
    },
    { $set: { isActive: false } }
  );

  return {
    cycle: newCycle,
    transitioned: true,
    previousCycleId: currentCycle.cycleId,
  };
}

module.exports = {
  getActiveCycle,
  syncPredictionCycle,
};

