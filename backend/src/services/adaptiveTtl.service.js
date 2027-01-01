const {
  selectCrossingArrival,
  parseTimestamp,
  isTrainCancelled,
  isTrainDiverted,
} = require("./crossing.service");
const { calculateClosureWindow } = require("./closure.service");

// Adaptive station-board TTL bands (milliseconds).
const STATION_TTL = {
  EMPTY: 35 * 60 * 1000, // No trains in next 2h
  FAR: 18 * 60 * 1000, // Next train > 45 min away
  APPROACHING: 7 * 60 * 1000, // Next train 15–45 min away
  IMMINENT: 3 * 60 * 1000, // Next train <= 15 min away or active closure
};

// Selective live-train TTL bands (milliseconds).
const TRAIN_TTL = {
  IMMINENT: 3 * 60 * 1000, // <= 15 min away or active closure (aligned with station board)
  APPROACHING: 7 * 60 * 1000, // 15–25 min away (aligned with station board)
  NOT_STARTED: 10 * 60 * 1000, // Train hasn't started yet — avoid polling every 3 min
  MISSING_LIVE: 8 * 60 * 1000,
  DEFAULT: 15 * 60 * 1000,
};

const MAX_BUDGET_TTL_MS = 60 * 60 * 1000; // Cap widened TTL at 60 min
const IMMINENT_TRAIN_MINUTES = 15; // 3-min live polling only when <= 15 min away
const APPROACHING_TRAIN_MINUTES = 25; // 7-min live polling when 15–25 min away
const MISSING_LIVE_FETCH_MINUTES = 60; // Call /trains/:num/live if missing live ETA & <= 60 min away

function isNotStartedStatus(stationItem) {
  const status = String(
    stationItem?.live?.type || stationItem?.train?.status || ""
  )
    .trim()
    .toLowerCase();
  return (
    status === "not-started" ||
    status === "not_started" ||
    status === "not started" ||
    status === "yet-to-start"
  );
}

function applyBudgetMultiplier(ttlMs, budgetMode = false) {
  if (!budgetMode) return ttlMs;
  return Math.min(MAX_BUDGET_TTL_MS, Math.round(ttlMs * 2));
}

/**
 * Determine whether a station-board train item has live ETA or delay data.
 */
function hasBoardLiveData(stationItem) {
  const live = stationItem?.live;
  if (!live || typeof live !== "object") return false;
  if (live.expectedArrivalTime) return true;
  if (live.delayMinutes != null && live.delayMinutes !== "" && !isNaN(Number(live.delayMinutes))) {
    return true;
  }
  return false;
}

/**
 * Build a normalized crossing result directly from a RailRadar station-board item,
 * avoiding a separate /trains/:number/live API call when board data is sufficient.
 */
function analyzeBoardItem(stationItem, stationCode = "LLU", now = new Date()) {
  if (!stationItem || !stationItem.train?.number) {
    return { affectsCrossing: false, reason: "invalid_board_item" };
  }

  const normalizedStationCode = (stationCode || "LLU").trim().toUpperCase();
  const stop = stationItem.stop || {};
  const live = stationItem.live || {};
  const train = stationItem.train || {};

  const boardStatus = String(live.type || train.status || "").toLowerCase();

  // Construct lightweight stop/train views compatible with existing helpers.
  const stopView = {
    stationCode: normalizedStationCode,
    sequence: stop.sequence,
    scheduledArrival: stop.scheduledArrival || stop.arrival || null,
    scheduledDeparture: stop.scheduledDeparture || stop.departure || null,
    expectedArrival: live.expectedArrivalTime || null,
    actualArrival: live.actualArrivalTime || null,
    delayArrival: live.delayMinutes ?? null,
    status: boardStatus || "upcoming",
    live,
  };

  const trainView = {
    trainNumber: train.number,
    trainName: train.name,
    status: boardStatus || "running",
    isCancelled: live.isCancelled === true || boardStatus === "cancelled",
    isDiverted: live.isDiverted === true || boardStatus === "diverted",
  };

  if (isTrainCancelled(trainView, stopView, normalizedStationCode)) {
    return { affectsCrossing: false, reason: "cancelled", crossing: stopView };
  }

  if (isTrainDiverted(trainView, stopView, normalizedStationCode)) {
    return { affectsCrossing: false, reason: "diverted", crossing: stopView };
  }

  if (boardStatus === "departed" || boardStatus === "passed") {
    return { affectsCrossing: false, reason: "passed", crossing: stopView };
  }

  const arrivalInfo = selectCrossingArrival(stopView, {
    stationItem,
    stationLive: live,
    trainData: trainView,
  });

  if (!arrivalInfo?.arrivalTime || isNaN(arrivalInfo.arrivalTime.getTime())) {
    return {
      affectsCrossing: false,
      reason: "missing_arrival",
      crossing: stopView,
    };
  }

  return {
    affectsCrossing: true,
    reason: "upcoming_board_train",
    relation: arrivalInfo.arrivalTime <= now ? "at_crossing" : "upcoming",
    crossing: stopView,
    arrivalInfo,
  };
}

/**
 * Decide whether to spend an extra /trains/:number/live request for this train.
 */
function shouldFetchLiveTrain(stationItem, now = new Date(), options = {}) {
  const { budgetMode = false, boardAnalysis = null, stationCode = "LLU" } = options;

  const analysis = boardAnalysis || analyzeBoardItem(stationItem, stationCode, now);

  // If the board already proves the train is cancelled, diverted, or passed, don't spend a call.
  if (
    analysis.reason === "cancelled" ||
    analysis.reason === "diverted" ||
    analysis.reason === "passed"
  ) {
    return { fetch: false, reason: `board_${analysis.reason}`, ttlMs: TRAIN_TTL.DEFAULT };
  }

  // Missing arrival time on board — fetch live train unless in budget mode.
  if (!analysis.arrivalInfo?.arrivalTime) {
    if (budgetMode) {
      return { fetch: false, reason: "budget_mode_missing_arrival", ttlMs: TRAIN_TTL.DEFAULT };
    }
    return {
      fetch: true,
      reason: "missing_arrival",
      ttlMs: TRAIN_TTL.MISSING_LIVE,
    };
  }

  const arrivalTime = analysis.arrivalInfo.arrivalTime;
  const closure = calculateClosureWindow(arrivalTime);
  if (closure && closure.end < now) {
    return { fetch: false, reason: "window_elapsed", ttlMs: TRAIN_TTL.DEFAULT };
  }

  const minutesUntil = (arrivalTime.getTime() - now.getTime()) / 60000;
  const isActiveClosure = Boolean(closure && now >= closure.start && now <= closure.end);
  const hasLive = hasBoardLiveData(stationItem);

  // In Budget Mode, rely on the station board whenever it already gives an arrival time.
  if (budgetMode && hasLive) {
    return {
      fetch: false,
      reason: "budget_mode_board_only",
      ttlMs: applyBudgetMultiplier(TRAIN_TTL.IMMINENT, true),
    };
  }

  // Imminent or active closure window (<= 15 min): authoritative live train telemetry.
  if (isActiveClosure || minutesUntil <= IMMINENT_TRAIN_MINUTES) {
    const baseTtl =
      !isActiveClosure && isNotStartedStatus(stationItem)
        ? TRAIN_TTL.NOT_STARTED
        : TRAIN_TTL.IMMINENT;
    return {
      fetch: true,
      reason: isActiveClosure ? "active_closure" : "imminent_train",
      ttlMs: applyBudgetMultiplier(baseTtl, budgetMode),
    };
  }

  // Approaching train (15–25 min): aligned with 7-min board TTL (10-min if not started).
  if (minutesUntil <= APPROACHING_TRAIN_MINUTES) {
    const baseTtl = isNotStartedStatus(stationItem)
      ? TRAIN_TTL.NOT_STARTED
      : TRAIN_TTL.APPROACHING;
    return {
      fetch: true,
      reason: isNotStartedStatus(stationItem)
        ? "not_started_approaching"
        : "approaching_train",
      ttlMs: applyBudgetMultiplier(baseTtl, budgetMode),
    };
  }

  // Mid-range train missing live ETA/delay on the station board.
  if (!hasLive && minutesUntil <= MISSING_LIVE_FETCH_MINUTES && !budgetMode) {
    return {
      fetch: true,
      reason: "missing_live_eta",
      ttlMs: TRAIN_TTL.MISSING_LIVE,
    };
  }

  // Far train or board already has live ETA — zero extra API call needed!
  return {
    fetch: false,
    reason: hasLive ? "board_live_sufficient" : "train_far",
    ttlMs: TRAIN_TTL.DEFAULT,
  };
}

/**
 * Compute proximity-aware adaptive TTL for the station board based on upcoming trains.
 */
function computeStationBoardTtl(upcomingTrains = [], now = new Date(), options = {}) {
  const { budgetMode = false } = options;

  if (!Array.isArray(upcomingTrains) || upcomingTrains.length === 0) {
    return {
      tier: "empty",
      ttlMs: applyBudgetMultiplier(STATION_TTL.EMPTY, budgetMode),
    };
  }

  let hasActiveClosure = false;
  let nearestMinutes = Infinity;

  for (const item of upcomingTrains) {
    if (item?.closure) {
      const start = new Date(item.closure.start);
      const end = new Date(item.closure.end);
      if (now >= start && now <= end) {
        hasActiveClosure = true;
        break;
      }
    }

    const rawArrival =
      item?.estimatedArrival ||
      item?.crossing?.crossing?.estimatedArrival ||
      item?.crossing?.crossing?.scheduledArrival;
    const parsed = parseTimestamp(rawArrival, now);
    if (parsed) {
      const diffMin = (parsed.getTime() - now.getTime()) / 60000;
      if (diffMin < nearestMinutes) {
        nearestMinutes = diffMin;
      }
    }
  }

  if (hasActiveClosure || nearestMinutes <= 15) {
    return {
      tier: "imminent",
      ttlMs: applyBudgetMultiplier(STATION_TTL.IMMINENT, budgetMode),
    };
  }

  if (nearestMinutes <= 45) {
    return {
      tier: "approaching",
      ttlMs: applyBudgetMultiplier(STATION_TTL.APPROACHING, budgetMode),
    };
  }

  return {
    tier: "far",
    ttlMs: applyBudgetMultiplier(STATION_TTL.FAR, budgetMode),
  };
}

module.exports = {
  STATION_TTL,
  TRAIN_TTL,
  IMMINENT_TRAIN_MINUTES,
  APPROACHING_TRAIN_MINUTES,
  MISSING_LIVE_FETCH_MINUTES,
  isNotStartedStatus,
  applyBudgetMultiplier,
  hasBoardLiveData,
  analyzeBoardItem,
  shouldFetchLiveTrain,
  computeStationBoardTtl,
};
