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


async function getCrossingStatus(req, res, next) {

  try {

    // 1. Get station board
    const stationData = await getLiveStationBoard();

    const now = new Date();

    const windowEnd =
      new Date(
        now.getTime() +
        UPCOMING_WINDOW_HOURS * 60 * 60 * 1000
      );


    // 2. Process trains in parallel
    const results = await Promise.all(

      stationData.trains.map(async (item) => {

        const trainNumber = item.train.number;

        try {

          const trainData =
            await getLiveTrain(trainNumber);


          const crossingResult =
            analyzeTrainForCrossing(trainData);


          // We only care about trains
          // that actually affect the crossing.
          if (!crossingResult.affectsCrossing) {

            return null;
          }


          const scheduledArrival =
            crossingResult.crossing?.scheduledArrival;


          if (!scheduledArrival) {
            return null;
          }


          const arrivalTime =
            new Date(scheduledArrival);


          // Ignore invalid dates
          if (isNaN(arrivalTime.getTime())) {
            return null;
          }


          // Ignore trains that have already passed
          if (arrivalTime < now) {
            return null;
          }


          // Ignore trains outside our upcoming window
          if (arrivalTime > windowEnd) {
            return null;
          }


          // Calculate closure
          const closure =
            calculateClosureWindow(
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


    // Remove trains filtered out above
    const upcomingTrains =
      results.filter(Boolean);


    // Sort by actual crossing arrival time
    upcomingTrains.sort(
      (a, b) =>
        new Date(
          a.crossing.crossing.scheduledArrival
        ).getTime()
        -
        new Date(
          b.crossing.crossing.scheduledArrival
        ).getTime()
    );


    // 3. Send final response
    res.json({

      success: true,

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


module.exports = {
  getCrossingStatus,
};