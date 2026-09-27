require("dotenv").config({
    path: "../.env"
});

const {
    getLiveStationBoard,
    getLiveTrain
} = require("./services/railRadar.service");

async function test() {
    try {

        console.log("🚆 Testing RailRadar service...\n");

        const stationData =
            await getLiveStationBoard();

        console.log(
            `Station: ${stationData.station.name}`
        );

        console.log(
            `Code: ${stationData.station.code}`
        );

        console.log(
            `Trains found: ${stationData.trains.length}`
        );

        if (stationData.trains.length > 0) {

            const firstTrain =
                stationData.trains[0];

            console.log(
                `\nTesting train: ${firstTrain.train.number}`
            );

            const trainData =
                await getLiveTrain(
                    firstTrain.train.number
                );

            console.log(
                `Train: ${trainData.trainNumber} - ${trainData.trainName}`
            );

            console.log(
                `Status: ${trainData.status}`
            );

            console.log(
                `Last updated: ${trainData.lastUpdatedAt}`
            );
        }

    } catch (error) {

        console.error("\n❌ RailRadar service failed");

        if (error.response) {

            console.error(
                "Status:",
                error.response.status
            );

            console.error(
                "Response:",
                error.response.data
            );

        } else {

            console.error(
                error.message
            );
        }
    }
}

test();