const axios = require("axios");

const {
    getOrFetch
} = require("./cache.service");

const API_KEY = process.env.RAILRADAR_API_KEY;
const BASE_URL = "https://api.railradar.in/v1";
const STATION = "LLU";

const STATION_CACHE_TTL = 15 * 60 * 1000; // 15 minutes
const TRAIN_CACHE_TTL = 15 * 60 * 1000;   // 15 minutes


function handleRailRadarError(error) {

    // RailRadar responded with an HTTP error
    if (error.response) {

        const status = error.response.status;

        const apiError = new Error(
            `RailRadar API returned ${status}`
        );

        apiError.status = status;
        apiError.source = "RailRadar";

        throw apiError;
    }


    // Request was sent but RailRadar did not respond
    if (error.request) {

        const apiError = new Error(
            "RailRadar API did not respond"
        );

        apiError.status = 503;
        apiError.source = "RailRadar";

        throw apiError;
    }


    // Something else went wrong
    throw error;
}


async function getLiveStationBoard() {

    const cacheKey = `station:${STATION}`;

    return getOrFetch(
        cacheKey,

        async () => {

            console.log(
                "RailRadar → fetching station board"
            );

            try {

                const response = await axios.get(
                    `${BASE_URL}/stations/${STATION}/live`,
                    {
                        params: {
                            hours: 2,
                            includeIntermediate: true
                        },
                        headers: {
                            Authorization: `Bearer ${API_KEY}`
                        }
                    }
                );

                return response.data.data;

            } catch (error) {

                handleRailRadarError(error);
            }
        },

        STATION_CACHE_TTL
    );
}


async function getLiveTrain(trainNumber) {

    const cacheKey = `train:${trainNumber}`;

    return getOrFetch(
        cacheKey,

        async () => {

            console.log(
                `RailRadar → fetching train ${trainNumber}`
            );

            try {

                const response = await axios.get(
                    `${BASE_URL}/trains/${trainNumber}/live`,
                    {
                        params: {
                            authoritative: true
                        },
                        headers: {
                            Authorization: `Bearer ${API_KEY}`
                        }
                    }
                );

                return response.data.data;

            } catch (error) {

                handleRailRadarError(error);
            }
        },

        TRAIN_CACHE_TTL
    );
}


module.exports = {
    getLiveStationBoard,
    getLiveTrain
};