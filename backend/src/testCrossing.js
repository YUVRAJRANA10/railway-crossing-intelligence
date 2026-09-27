require("dotenv").config({
    path: "../.env"
});

const {
    getLiveStationBoard,
    getLiveTrain
} = require("./services/railRadar.service");

const {
    analyzeTrainForCrossing
} = require("./services/crossing.service");

async function test() {
    try {
        console.log("\n🚆 Testing crossing service...\n");

        // Get current trains around Lalru
        const stationData = await getLiveStationBoard();

        console.log(
            `Station: ${stationData.station.name}`
        );

        console.log(
            `Trains found: ${stationData.trains.length}\n`
        );

        for (const train of stationData.trains) {

            const trainNumber = train.train.number;

            console.log(
                `Checking train ${trainNumber}...`
            );

            try {
                // Get detailed live data
                const trainData =
                    await getLiveTrain(trainNumber);

                // Run our crossing logic
                const result =
                    analyzeTrainForCrossing(trainData);

                console.log({
                    train: trainNumber,
                    name: trainData.trainName,
                    status: trainData.status,
                    affectsCrossing: result.affectsCrossing,
                    reason: result.reason,
                    relation: result.relation || null
                });

                console.log("--------------------------------");

            } catch (error) {

                console.log(
                    `⚠️ Could not process ${trainNumber}`
                );

                console.log(
                    error.response?.data || error.message
                );
            }
        }

    } catch (error) {

        console.error(
            "\n❌ Crossing service test failed"
        );

        console.error(
            error.response?.data || error.message
        );
    }
}

test();