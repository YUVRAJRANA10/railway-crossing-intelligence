const axios = require("axios");

const { getOrFetch } = require("./cache.service");

const BASE_URL = "https://api.railradar.in/v1";
const STATION_CACHE_TTL = 15 * 60 * 1000;
const TRAIN_CACHE_TTL = 15 * 60 * 1000;

const API_KEYS = [
  process.env.RAILRADAR_API_KEY,
  process.env.RAILRADAR_BACKUP_API_KEY,
].filter(Boolean);

let activeApiKeyIndex = 0;

function isQuotaOrRateLimitError(error) {
  const status = error.response?.status;
  const responseText = JSON.stringify(error.response?.data || "").toLowerCase();

  return (
    status === 429 ||
    (status === 403 &&
      /(quota|rate.?limit|usage limit|too many requests|exhausted)/i.test(
        responseText
      ))
  );
}

function getActiveApiKey() {
  const apiKey = API_KEYS[activeApiKeyIndex];

  if (!apiKey) {
    const error = new Error("No RailRadar API key is configured");
    error.status = 503;
    error.source = "RailRadar";
    throw error;
  }

  return apiKey;
}

function rotateApiKey() {
  if (activeApiKeyIndex >= API_KEYS.length - 1) {
    return false;
  }

  activeApiKeyIndex += 1;
  console.warn(
    `RailRadar API key ${activeApiKeyIndex} is now active after the previous key reached its usage limit`
  );
  return true;
}

async function requestWithApiKeyFailover(request) {
  const attemptedApiKeyIndex = activeApiKeyIndex;

  try {
    return await request(getActiveApiKey());
  } catch (error) {
    if (!isQuotaOrRateLimitError(error)) {
      throw error;
    }

    // Another concurrent request may already have rotated the active key.
    // In that case, reuse the new key instead of failing this request.
    if (
      activeApiKeyIndex === attemptedApiKeyIndex &&
      !rotateApiKey()
    ) {
      throw error;
    }

    return request(getActiveApiKey());
  }
}

// Convert RailRadar errors into errors our API can handle.
function handleRailRadarError(error) {
  if (error.response) {
    const status = error.response.status;

    const apiError = new Error(`RailRadar API returned ${status}`);

    apiError.status = status;
    apiError.source = "RailRadar";

    throw apiError;
  }

  if (error.request) {
    const apiError = new Error("RailRadar API did not respond");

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

  const normalizedStationCode = stationCode.trim().toUpperCase();
  const cacheKey = `station:${normalizedStationCode}`;

  return getOrFetch(
    cacheKey,
    async () => {
      console.log(
        `RailRadar → fetching station board ${normalizedStationCode}`
      );

      try {
        const response = await requestWithApiKeyFailover((apiKey) =>
          axios.get(`${BASE_URL}/stations/${normalizedStationCode}/live`, {
            params: {
              hours: 2,
              includeIntermediate: true,
            },
            headers: {
              Authorization: `Bearer ${apiKey}`,
            },
          })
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
      console.log(`RailRadar → fetching train ${trainNumber}`);

      try {
        const response = await requestWithApiKeyFailover((apiKey) =>
          axios.get(`${BASE_URL}/trains/${trainNumber}/live`, {
            params: {
              authoritative: true,
            },
            headers: {
              Authorization: `Bearer ${apiKey}`,
            },
          })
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
