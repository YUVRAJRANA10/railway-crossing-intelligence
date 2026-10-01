const axios = require("axios");

const {
    getOrFetch
} = require("./cache.service");

const API_KEY = process.env.RAILRADAR_API_KEY;
const BASE_URL = "https://api.railradar.in/v1";
const STATION = "LLU";

const STATION_CACHE_TTL = 2 * 60 * 1000; // 2 minutes
const TRAIN_CACHE_TTL = 60 * 1000;       // 1 minute


async function getLiveStationBoard() {

    const cacheKey = `station:${STATION}`;

    return getOrFetch(
        cacheKey,

        async () => {

            console.log(
                "RailRadar → fetching station board"
            );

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
        },

        TRAIN_CACHE_TTL
    );
}


module.exports = {
    getLiveStationBoard,
    getLiveTrain
};