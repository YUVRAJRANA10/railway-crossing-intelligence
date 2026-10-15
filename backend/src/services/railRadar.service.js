const axios = require("axios");

const { getOrFetch } = require("./cache.service");

const API_KEY = process.env.RAILRADAR_API_KEY;
const BASE_URL = "https://api.railradar.in/v1";

const STATION_CACHE_TTL = 15 * 60 * 1000;
const TRAIN_CACHE_TTL = 15 * 60 * 1000;

// Convert RailRadar errors into errors our API can handle.
function handleRailRadarError(error) {
  if (error.response) {
    const status = error.response.status;

    const apiError = new Error(
      `RailRadar API returned ${status}`
    );

    apiError.status = status;
    apiError.source = "RailRadar";

    throw apiError;
  }

  if (error.request) {
    const apiError = new Error(
      "RailRadar API did not respond"
    );

    apiError.status = 503;
    apiError.source = "RailRadar";

    throw apiError;
  }

  throw error;
}

// Fetch the live station board for a configured station.
async function getLiveStationBoard(stationCode) {
  if (!stationCode) {
    throw new Error("A station code is required");
  }

  const normalizedStationCode = stationCode
    .trim()
    .toUpperCase();

  const cacheKey = `station:${normalizedStationCode}`;

  return getOrFetch(
    cacheKey,
    async () => {
      console.log(
        `RailRadar → fetching station board ${normalizedStationCode}`
      );

      try {
        const response = await axios.get(
          `${BASE_URL}/stations/${normalizedStationCode}/live`,
          {
            params: {
              hours: 2,
              includeIntermediate: true,
            },
            headers: {
              Authorization: `Bearer ${API_KEY}`,
            },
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

// Fetch live data for an individual train.
async function getLiveTrain(trainNumber) {
  if (!trainNumber) {
    throw new Error("A train number is required");
  }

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
              authoritative: true,
            },
            headers: {
              Authorization: `Bearer ${API_KEY}`,
            },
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
  getLiveTrain,
};