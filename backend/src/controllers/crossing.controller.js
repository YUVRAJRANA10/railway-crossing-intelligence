const mongoose = require("mongoose");

const Crossing = require("../models/Crossing");

const {
  getLiveStationBoard,
  getLiveTrain,
} = require("../services/railRadar.service");

const {
  analyzeTrainForCrossing,
  selectCrossingArrival,
} = require("../services/crossing.service");

const {
  calculateClosureWindow,
  mergeClosureWindows,
} = require("../services/closure.service");

const {
  getActiveCycle,
  syncPredictionCycle,
} = require("../services/predictionCycle.service");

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

// Get the prediction for a selected crossing.
async function getCrossingStatus(req, res, next) {
  try {
    const crossingId = req.params.crossingId;

    const crossing = await findCrossingById(crossingId);

    const stationCode = crossing.dataSource.stationCode;

    // Get the station board for this crossing's configured source.
    const stationData = await getLiveStationBoard(stationCode);

    if (!stationData || !stationData.station || !Array.isArray(stationData.trains)) {
      const error = new Error("RailRadar returned incomplete station data; the current prediction was preserved.");
      error.status = 503;
      error.source = "RailRadar";
      throw error;
    }

    const now = new Date();

    const windowEnd = new Date(
      now.getTime() +
        UPCOMING_WINDOW_HOURS * 60 * 60 * 1000
    );

    // Fetch and analyze the trains concurrently.
    let failedTrainCount = 0;
    const results = await Promise.all(
      stationData.trains.map(async (item) => {
        const trainNumber = item?.train?.number;

        if (!trainNumber) {
          failedTrainCount += 1;
          return null;
        }

        try {
          const trainData = await getLiveTrain(trainNumber);

          if (!trainData || !Array.isArray(trainData.route)) {
            failedTrainCount += 1;
            return null;
          }

          const crossingResult = analyzeTrainForCrossing(
            trainData,
            stationCode,
            { stationItem: item, stationLive: item.live }
          );

          if (!crossingResult.affectsCrossing) {
            return null;
          }

          const arrivalInfo =
            crossingResult.arrivalInfo ||
            selectCrossingArrival(crossingResult.crossing, {
              stationItem: item,
              stationLive: item.live,
              trainData,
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

          // Ignore trains whose closure window has completely elapsed.
          // This keeps trains whose arrival was just recorded (e.g. 30 seconds ago)
          // visible during their active +2 min clearance window.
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
            status: trainData.status,
            crossing: crossingResult,
            closure,
            estimatedArrival: arrivalIso,
            arrivalSource: arrivalInfo.source,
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

    // Merge overlapping closure windows to accurately account for multi-train closures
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

    const dataComplete = failedTrainCount === 0;
    const cycleResult = dataComplete
      ? await syncPredictionCycle(crossing._id, {
          activeClosure: activeClosureBlock,
          trainNumber: activeTrain?.train,
          now,
        })
      : { cycle: await getActiveCycle(crossing._id), transitioned: false };
    const { cycle: activeCycle } = cycleResult;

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
      dataWarning: dataComplete
        ? null
        : "Train information is incomplete. The last confirmed prediction is being shown.",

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

module.exports = {
  getCrossingStatus,
  getAllCrossings,
  createCrossing,
};
