require("dotenv").config({
  path: "../.env",
});

const {
  getLiveStationBoard,
  getLiveTrain,
} = require("./services/railRadar.service");

const { analyzeTrainForCrossing } = require("./services/crossing.service");

const { calculateClosureWindow } = require("./services/closure.service");

async function test() {
  try {
    console.log("\n🚆 Testing complete crossing pipeline...\n");

    const stationData = await getLiveStationBoard();

    console.log(`Station: ${stationData.station.name}`);

    console.log(`Trains found: ${stationData.trains.length}\n`);

    for (const train of stationData.trains) {
      const trainNumber = train.train.number;

      try {
        const trainData = await getLiveTrain(trainNumber);
        const crossingResult = analyzeTrainForCrossing(trainData);

        if (crossingResult.affectsCrossing) {
          console.log("\n🔎 RAW LLU DATA:");

          console.dir(crossingResult.crossing, { depth: null });
        }

        if (!crossingResult.affectsCrossing) {
          console.log(`${trainNumber} → ${crossingResult.reason}`);

          continue;
        }

        const closure = calculateClosureWindow(crossingResult.crossing);

        console.log("--------------------------------");
        console.log(`🚆 ${trainNumber} - ${trainData.trainName}`);

        console.log(`Status: ${trainData.status}`);

        console.log(`Crossing: ${crossingResult.reason}`);

        console.log(
          `Scheduled LLU arrival: ${
            crossingResult.crossing.scheduledArrival || "N/A"
          }`,
        );

        if (closure) {
          console.log(
            `Estimated closure: ${closure.start.toLocaleTimeString()} → ${closure.end.toLocaleTimeString()}`,
          );
        } else {
          console.log("Estimated closure: unavailable");
        }
      } catch (error) {
        console.log(`⚠️ Could not process ${trainNumber}`);
      }
    }

    console.log("\n--------------------------------");
    console.log("✅ Complete pipeline test finished");
  } catch (error) {
    console.error("\n❌ Pipeline test failed");

    console.error(error.response?.data || error.message);
  }
}

test();
