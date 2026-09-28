const {
    getLiveStationBoard,
    getLiveTrain
} = require("../services/railRadar.service");

const {
    analyzeTrainForCrossing
} = require("../services/crossing.service");

const {
    calculateClosureWindow
} = require("../services/closure.service");


async function getCrossingStatus(req, res) {

    try {

        const stationData = await getLiveStationBoard();

        const results = [];

        for (const item of stationData.trains) {

            const trainNumber = item.train.number;

            try {

                const trainData = await getLiveTrain(trainNumber);

                const crossingResult =
                    analyzeTrainForCrossing(trainData);

                let closure = null;

                if (crossingResult.affectsCrossing) {

                    closure = calculateClosureWindow(
                        crossingResult.crossing
                    );
                }

                results.push({
                    train: trainNumber,
                    name: item.train.name,
                    status: trainData.status,
                    crossing: crossingResult,
                    closure
                });

            } catch (error) {

                console.error(
                    `Failed to process train ${trainNumber}`,
                    error.message
                );

            }
        }

        res.json({
            success: true,
            station: stationData.station,
            trains: results
        });

    } catch (error) {

        console.error("Crossing controller error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to get crossing status"
        });
    }
}


module.exports = {
    getCrossingStatus
};