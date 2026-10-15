const mongoose = require("mongoose");

const Crossing = require("../models/Crossing");

const {
  getLiveStationBoard,
  getLiveTrain,
} = require("../services/railRadar.service");

const {
  analyzeTrainForCrossing,
} = require("../services/crossing.service");

const {
  calculateClosureWindow,
} = require("../services/closure.service");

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

    const now = new Date();

    const windowEnd = new Date(
      now.getTime() +
        UPCOMING_WINDOW_HOURS * 60 * 60 * 1000
    );

    // Fetch and analyze the trains concurrently.
    const results = await Promise.all(
      stationData.trains.map(async (item) => {
        const trainNumber = item.train.number;

        try {
          const trainData = await getLiveTrain(trainNumber);

          const crossingResult = analyzeTrainForCrossing(
            trainData,
            stationCode
          );

          if (!crossingResult.affectsCrossing) {
            return null;
          }

          const scheduledArrival =
            crossingResult.crossing?.scheduledArrival;

          if (!scheduledArrival) {
            return null;
          }

          const arrivalTime = new Date(scheduledArrival);

          if (isNaN(arrivalTime.getTime())) {
            return null;
          }

          // Ignore trains whose expected arrival is in the past.
          if (arrivalTime < now) {
            return null;
          }

          // Keep only arrivals within the next two hours.
          if (arrivalTime > windowEnd) {
            return null;
          }

          const closure = calculateClosureWindow(
            crossingResult.crossing
          );

          return {
            train: trainNumber,
            name: item.train.name,
            status: trainData.status,
            crossing: crossingResult,
            closure,
          };
        } catch (error) {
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
    upcomingTrains.sort(
      (a, b) =>
        new Date(
          a.crossing.crossing.scheduledArrival
        ).getTime() -
        new Date(
          b.crossing.crossing.scheduledArrival
        ).getTime()
    );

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

      window: {
        hours: UPCOMING_WINDOW_HOURS,
        start: now,
        end: windowEnd,
      },

      trains: upcomingTrains,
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

// Create a crossing record.
async function createCrossing(req, res, next) {
  try {
    const crossing = await Crossing.create(req.body);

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