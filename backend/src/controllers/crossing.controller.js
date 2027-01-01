const mongoose = require("mongoose");

const Crossing = require("../models/Crossing");

const {
  getLiveStationBoardWithMeta,
  getLiveTrainWithMeta,
  getRailRadarQuotaSummary,
  updateStationBoardCacheTtl,
} = require("../services/railRadar.service");

const {
  analyzeTrainForCrossing,
  selectCrossingArrival,
} = require("../services/crossing.service");

const {
  analyzeBoardItem,
  shouldFetchLiveTrain,
  computeStationBoardTtl,
} = require("../services/adaptiveTtl.service");

const {
  calculateClosureWindow,
  mergeClosureWindows,
} = require("../services/closure.service");

const {
  getActiveCycle,
  syncPredictionCycle,
} = require("../services/predictionCycle.service");
const PredictionCycle = require("../models/PredictionCycle");
const { getOrFetch } = require("../services/cache.service");
const { computePeakHourInsights } = require("../services/insights.service");
const { broadcastCycleChanged } = require("../services/chatSocket.service");

const INSIGHTS_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour (zero RailRadar calls)

const UPCOMING_WINDOW_HOURS = 2;

// Load a crossing using its MongoDB ID.
async function findCrossingById(crossingId) {
  if (!mongoose.isValidObjectId(crossingId)) {
    const error = new Error("Invalid crossing ID");
    error.status = 400;
    throw error;
  }

  const crossing = await Crossing.findById(crossingId);

  if (!crossing || !crossing.isActive) {
    const error = new Error("Crossing not found");
    error.status = 404;
    throw error;
  }

  if (
    crossing.dataSource?.provider !== "railradar" ||
    !crossing.dataSource?.stationCode
  ) {
    const error = new Error(
      "Crossing does not have a valid RailRadar configuration"
    );

    error.status = 422;
    throw error;
  }

  return crossing;
}

// Get the prediction for a selected crossing using board-first + adaptive TTL.
async function getCrossingStatus(req, res, next) {
  try {
    const crossingId = req.params.crossingId;

    const crossing = await findCrossingById(crossingId);

    const stationCode = crossing.dataSource.stationCode;

    // Check remaining quota to enable automatic Budget Mode when <= 20% remains.
    const quotaSummary = await getRailRadarQuotaSummary();
    const budgetMode = quotaSummary.budgetMode;

    // 1. Fetch station board (1 RailRadar call on cache miss; 0 on L1/L2 hit).
    const stationMeta = await getLiveStationBoardWithMeta(stationCode);
    const stationData = stationMeta.value;

    if (!stationData || !stationData.station || !Array.isArray(stationData.trains)) {
      const error = new Error(
        "RailRadar returned incomplete station data; the current prediction was preserved."
      );
      error.status = 503;
      error.source = "RailRadar";
      throw error;
    }

    const now = new Date();
    const windowEnd = new Date(
      now.getTime() + UPCOMING_WINDOW_HOURS * 60 * 60 * 1000
    );

    // 2. Analyze every board item locally first; call /trains/:num/live only when warranted.
    let failedTrainCount = 0;
    let liveTrainCallsMade = 0;
    let anyStaleData = Boolean(stationMeta.isStale);
    let oldestFetchedAt = stationMeta.fetchedAt
      ? new Date(stationMeta.fetchedAt)
      : now;

    const results = await Promise.all(
      stationData.trains.map(async (item) => {
        const trainNumber = item?.train?.number;

        if (!trainNumber) {
          failedTrainCount += 1;
          return null;
        }

        try {
          const boardResult = analyzeBoardItem(item, stationCode, now);
          const fetchDecision = shouldFetchLiveTrain(item, now, {
            budgetMode,
            boardAnalysis: boardResult,
            stationCode,
          });

          let crossingResult = boardResult;
          let trainStatus = item?.live?.type || item?.train?.status || "running";
          let dataOrigin = "station_board";

          if (fetchDecision.fetch) {
            try {
              const trainMeta = await getLiveTrainWithMeta(trainNumber, {
                ttlMs: fetchDecision.ttlMs,
              });

              if (trainMeta.source === "fresh") {
                liveTrainCallsMade += 1;
              }
              if (trainMeta.isStale) {
                anyStaleData = true;
              }
              if (
                trainMeta.fetchedAt &&
                new Date(trainMeta.fetchedAt) < oldestFetchedAt
              ) {
                oldestFetchedAt = new Date(trainMeta.fetchedAt);
              }

              const trainData = trainMeta.value;
              if (trainData && Array.isArray(trainData.route)) {
                crossingResult = analyzeTrainForCrossing(
                  trainData,
                  stationCode,
                  { stationItem: item, stationLive: item.live }
                );
                trainStatus = trainData.status || trainStatus;
                dataOrigin = "live_train";
              } else if (!boardResult.affectsCrossing) {
                failedTrainCount += 1;
                return null;
              }
            } catch (liveErr) {
              // If live-train fetch fails but the station board already has a usable ETA,
              // gracefully degrade to board data instead of dropping the train.
              if (boardResult.affectsCrossing && boardResult.arrivalInfo?.arrivalTime) {
                anyStaleData = true;
                console.warn(
                  `Falling back to station board for train ${trainNumber}: ${liveErr.message}`
                );
              } else {
                failedTrainCount += 1;
                console.error(
                  `Failed to process train ${trainNumber}:`,
                  liveErr.message
                );
                return null;
              }
            }
          }

          if (!crossingResult.affectsCrossing) {
            return null;
          }

          const arrivalInfo =
            crossingResult.arrivalInfo ||
            selectCrossingArrival(crossingResult.crossing, {
              stationItem: item,
              stationLive: item.live,
            });

          if (!arrivalInfo?.arrivalTime) {
            return null;
          }

          const arrivalTime = arrivalInfo.arrivalTime;
          if (isNaN(arrivalTime.getTime())) {
            return null;
          }

          const closure = calculateClosureWindow(arrivalTime);
          if (!closure) {
            return null;
          }

          // Keep trains whose arrival was just recorded visible during their +2 min clearance window.
          if (closure.end < now) {
            return null;
          }

          // Keep only trains whose closure begins within the upcoming window horizon.
          if (closure.start > windowEnd) {
            return null;
          }

          const arrivalIso = arrivalTime.toISOString();
          crossingResult.estimatedArrival = arrivalIso;
          crossingResult.arrivalSource = arrivalInfo.source;
          if (crossingResult.crossing) {
            crossingResult.crossing.estimatedArrival = arrivalIso;
            crossingResult.crossing.arrivalSource = arrivalInfo.source;
          }

          return {
            train: trainNumber,
            name: item.train.name,
            status: trainStatus,
            crossing: crossingResult,
            closure,
            estimatedArrival: arrivalIso,
            arrivalSource: arrivalInfo.source,
            dataOrigin,
          };
        } catch (error) {
          failedTrainCount += 1;
          console.error(
            `Failed to process train ${trainNumber}:`,
            error.message
          );
          return null;
        }
      })
    );

    const upcomingTrains = results.filter(Boolean);

    // Sort by expected arrival time.
    upcomingTrains.sort((a, b) => {
      const timeA = new Date(
        a.estimatedArrival ||
          a.crossing?.crossing?.estimatedArrival ||
          a.crossing?.crossing?.scheduledArrival
      ).getTime();

      const timeB = new Date(
        b.estimatedArrival ||
          b.crossing?.crossing?.estimatedArrival ||
          b.crossing?.crossing?.scheduledArrival
      ).getTime();

      return timeA - timeB;
    });

    // 3. Recompute adaptive station-board TTL from the actual upcoming trains.
    const { tier: ttlTier, ttlMs: adaptiveBoardTtlMs } = computeStationBoardTtl(
      upcomingTrains,
      now,
      { budgetMode }
    );

    if (
      stationMeta.source === "fresh" ||
      Math.abs((stationMeta.ttlMs || 0) - adaptiveBoardTtlMs) > 60 * 1000
    ) {
      await updateStationBoardCacheTtl(stationCode, adaptiveBoardTtlMs);
    }

    // Merge overlapping closure windows to accurately account for multi-train closures.
    const closureWindows = upcomingTrains
      .map((item) => item.closure)
      .filter(Boolean);

    const mergedClosures = mergeClosureWindows(closureWindows);

    const activeClosureBlock =
      mergedClosures.find(
        (window) => now >= window.start && now <= window.end
      ) || null;

    const activeTrain = upcomingTrains.find(
      (item) =>
        item.closure &&
        now >= new Date(item.closure.start) &&
        now <= new Date(item.closure.end)
    );

    const ageSeconds = Math.max(
      0,
      Math.floor((now.getTime() - oldestFetchedAt.getTime()) / 1000)
    );
    const ageMinutes = Math.max(1, Math.round(ageSeconds / 60));

    const dataComplete = failedTrainCount === 0 && !anyStaleData;
    const cycleResult = dataComplete
      ? await syncPredictionCycle(crossing._id, {
          activeClosure: activeClosureBlock,
          trainNumber: activeTrain?.train,
          now,
        })
      : { cycle: await getActiveCycle(crossing._id), transitioned: false };
    const { cycle: activeCycle } = cycleResult;

    if (cycleResult.transitioned) {
      broadcastCycleChanged(String(crossing._id), {
        crossingId: String(crossing._id),
        predictionCycleId: activeCycle.cycleId,
        previousCycleId: cycleResult.previousCycleId || null,
        predictedState: activeCycle.state,
      });
    }

    const dataWarning = dataComplete
      ? null
      : anyStaleData
      ? `Showing last known railway data (${ageMinutes} min old) while live data refreshes.`
      : "Train information is incomplete. The last confirmed prediction is being shown.";

    res.json({
      success: true,

      crossing: {
        id: crossing._id,
        name: crossing.name,
        slug: crossing.slug,
        gateNumber: crossing.gateNumber,
        location: crossing.location,
      },

      station: stationData.station,

      generatedAt: now,

      predictionCycleId: activeCycle.cycleId,
      predictedState: activeCycle.state,
      dataComplete,
      dataWarning,

      freshness: {
        lastUpdatedAt: oldestFetchedAt.toISOString(),
        ageSeconds,
        isStale: anyStaleData,
        cacheSource: stationMeta.source,
        ttlTier,
        nextRefreshTtlSeconds: Math.round(adaptiveBoardTtlMs / 1000),
        liveTrainCallsMade,
        totalBoardTrains: stationData.trains.length,
        budgetMode,
      },

      window: {
        hours: UPCOMING_WINDOW_HOURS,
        start: now,
        end: windowEnd,
      },

      trains: upcomingTrains,
      closures: mergedClosures,
      activeClosure: activeClosureBlock,
    });
  } catch (error) {
    next(error);
  }
}

// List all active crossings.
async function getAllCrossings(req, res, next) {
  try {
    const crossings = await Crossing.find({
      isActive: true,
    }).sort({ name: 1 });

    res.json({
      success: true,
      count: crossings.length,
      crossings,
    });
  } catch (error) {
    next(error);
  }
}

// ---------------------------------------------------------------------------
// Admin UID allowlist — list Firebase UIDs allowed to create crossings.
// Set ADMIN_UIDS in .env as a comma-separated list of Firebase UIDs.
// If the env var is absent, creation is disabled in all environments.
// ---------------------------------------------------------------------------
function getAdminUids() {
  const raw = process.env.ADMIN_UIDS || "";
  return raw
    .split(",")
    .map((uid) => uid.trim())
    .filter(Boolean);
}

// Create a crossing record.
// Requires: authenticated user whose Firebase UID is in ADMIN_UIDS.
async function createCrossing(req, res, next) {
  try {
    const adminUids = getAdminUids();

    if (adminUids.length === 0) {
      return res.status(503).json({
        success: false,
        message:
          "Crossing creation is not enabled. Configure ADMIN_UIDS to activate it.",
      });
    }

    if (!adminUids.includes(req.user.uid)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to create crossings.",
      });
    }

    // Allowlist only the fields we expect; discard everything else.
    const { name, slug, gateNumber, location, dataSource } = req.body;

    if (!name || !slug || !gateNumber || !location || !dataSource) {
      return res.status(400).json({
        success: false,
        message:
          "Missing required fields: name, slug, gateNumber, location, dataSource.",
      });
    }

    const crossing = await Crossing.create({
      name,
      slug,
      gateNumber,
      location,
      dataSource,
    });

    res.status(201).json({
      success: true,
      crossing,
    });
  } catch (error) {
    next(error);
  }
}

// Public: peak closure-hour insights built strictly from recorded CLOSED cycles.
// Returns `ready: false` until the crossing meets strong-history thresholds.
async function getCrossingInsights(req, res, next) {
  try {
    const { crossingId } = req.params;
    const crossing = await findCrossingById(crossingId);

    const insights = await getOrFetch(
      `insights:${crossing._id}`,
      async () => {
        const closedCycles = await PredictionCycle.find({
          crossingId: crossing._id,
          state: "CLOSED",
        })
          .select("closureStart closureEnd createdAt -_id")
          .sort({ closureStart: -1 })
          .limit(500)
          .lean();

        return computePeakHourInsights(closedCycles);
      },
      INSIGHTS_CACHE_TTL_MS,
      { allowStaleFallback: true }
    );

    res.json({
      success: true,
      crossingId: crossing._id,
      ...insights,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getCrossingStatus,
  getCrossingInsights,
  getAllCrossings,
  createCrossing,
};
