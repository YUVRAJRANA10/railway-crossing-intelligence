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


async function getCrossingStatus(req, res, next) {

  try {

    // 1. Get station board
    const stationData = await getLiveStationBoard();


    // 2. Process all trains in parallel
    const results = await Promise.all(

      stationData.trains.map(async (item) => {

        const trainNumber = item.train.number;

        try {

          // Cache handles HIT / MISS / request deduplication
          const trainData =
            await getLiveTrain(trainNumber);


          // Analyze train
          const crossingResult =
            analyzeTrainForCrossing(trainData);


          // Calculate closure only if train affects crossing
          let closure = null;

          if (crossingResult.affectsCrossing) {

            closure =
              calculateClosureWindow(
                crossingResult.crossing
              );
          }


          return {
            train: trainNumber,
            name: item.train.name,
            status: trainData.status,
            crossing: crossingResult,
            closure,
          };


        } catch (error) {

          // One train failing should not
          // destroy the entire station response.

          console.error(
            `Failed to process train ${trainNumber}:`,
            error.message
          );

          return {
            train: trainNumber,
            name: item.train.name,
            status: "unavailable",
            crossing: null,
            closure: null,
            error: error.message,
          };
        }
      })
    );


    // 3. Send final response
    res.json({
      success: true,
      station: stationData.station,
      trains: results,
    });


  } catch (error) {

    // Station-level failure
    // goes to centralized error middleware.

    next(error);
  }
}


module.exports = {
  getCrossingStatus,
};