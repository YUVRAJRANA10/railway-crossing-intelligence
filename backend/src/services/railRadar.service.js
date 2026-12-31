const axios = require("axios");

const {
  getOrFetchWithMeta,
  updateCacheTtl,
} = require("./cache.service");

const {
  pickAvailableKeyIndex,
  recordApiCall,
  getQuotaSummary,
} = require("./quota.service");

const BASE_URL = "https://api.railradar.in/v1";

// Fallback defaults when adaptive TTL is not explicitly overridden.
const STATION_CACHE_TTL = 15 * 60 * 1000;
const TRAIN_CACHE_TTL = 15 * 60 * 1000;

function getConfiguredApiKeys() {
  return [
    process.env.RAILRADAR_API_KEY,
    process.env.RAILRADAR_BACKUP_API_KEY,
    process.env.RAILRADAR_BACKUP_API_KEY_2,
  ].filter(Boolean);
}

function classifyLimitError(error) {
  const status = error.response?.status;
  const responseText = JSON.stringify(error.response?.data || "").toLowerCase();

  const isQuotaText =
    /(quota|usage.?limit|monthly.?limit|limit.?exceeded|exhausted|credits?)/i.test(
      responseText
    );
  const isRateText = /(rate.?limit|too many requests|per.?min)/i.test(
    responseText
  );

  if (status === 429) {
    // 429 can be either a short burst rate limit or monthly quota exhaustion.
    return {
      isQuotaExhausted: isQuotaText && !isRateText,
      isRateLimit: !isQuotaText || isRateText,
    };
  }

  if (status === 403 && (isQuotaText || isRateText)) {
    return {
      isQuotaExhausted: isQuotaText,
      isRateLimit: !isQuotaText && isRateText,
    };
  }

  return { isQuotaExhausted: false, isRateLimit: false };
}

/**
 * Perform a RailRadar HTTP call with per-key quota tracking and self-healing failover.
 * Never logs or exposes API key values.
 */
async function requestWithApiKeyFailover(requestFn, options = {}) {
  const keys = getConfiguredApiKeys();
  if (keys.length === 0) {
    const error = new Error("No RailRadar API key is configured");
    error.status = 503;
    error.source = "RailRadar";
    throw error;
  }

  const httpGet = options.httpClient || axios.get;
  const maxAttempts = keys.length;
  const attempted = new Set();
  let lastError = null;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    let keyIndex = await pickAvailableKeyIndex(keys.length);
    if (attempted.has(keyIndex)) {
      keyIndex = keys.findIndex((_, idx) => !attempted.has(idx));
    }
    if (keyIndex < 0) break;

    attempted.add(keyIndex);
    const apiKey = keys[keyIndex];

    try {
      const response = await requestFn(apiKey, httpGet);
      await recordApiCall(keyIndex, response?.status || 200);
      return response;
    } catch (error) {
      lastError = error;
      const status = error.response?.status;
      const { isQuotaExhausted, isRateLimit } = classifyLimitError(error);

      await recordApiCall(keyIndex, status, {
        isQuotaExhausted,
        isRateLimit,
      });

      if (!isQuotaExhausted && !isRateLimit) {
        throw error;
      }

      if (attempt + 1 < maxAttempts) {
        const reason = isQuotaExhausted ? "quota exhausted" : "rate-limited";
        console.warn(
          `RailRadar key slot ${keyIndex} ${reason} (HTTP ${status}); failing over to backup slot`
        );
      }
    }
  }

  throw lastError;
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

// Fetch the live station board along with cache/freshness metadata.
async function getLiveStationBoardWithMeta(stationCode, options = {}) {
  if (!stationCode) {
    throw new Error("A station code is required");
  }

  const normalizedStationCode = stationCode.trim().toUpperCase();
  const cacheKey = `station:${normalizedStationCode}`;
  const ttl = options.ttlMs ?? STATION_CACHE_TTL;

  try {
    return await getOrFetchWithMeta(
      cacheKey,
      async () => {
        console.log(
          `RailRadar → fetching station board ${normalizedStationCode}`
        );

        try {
          const response = await requestWithApiKeyFailover((apiKey, httpGet) =>
            httpGet(`${BASE_URL}/stations/${normalizedStationCode}/live`, {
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
      ttl,
      {
        forceRefresh: options.forceRefresh,
        allowStaleFallback: options.allowStaleFallback ?? true,
      }
    );
  } catch (error) {
    throw error;
  }
}

// Backward-compatible wrapper returning raw station data.
async function getLiveStationBoard(stationCode, options = {}) {
  const result = await getLiveStationBoardWithMeta(stationCode, options);
  return result.value;
}

// Fetch live data for an individual train along with cache/freshness metadata.
async function getLiveTrainWithMeta(trainNumber, options = {}) {
  if (!trainNumber) {
    throw new Error("A train number is required");
  }

  const cacheKey = `train:${trainNumber}`;
  const ttl = options.ttlMs ?? TRAIN_CACHE_TTL;

  return getOrFetchWithMeta(
    cacheKey,
    async () => {
      console.log(`RailRadar → fetching train ${trainNumber}`);

      try {
        const response = await requestWithApiKeyFailover((apiKey, httpGet) =>
          httpGet(`${BASE_URL}/trains/${trainNumber}/live`, {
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
    ttl,
    {
      forceRefresh: options.forceRefresh,
      allowStaleFallback: options.allowStaleFallback ?? true,
    }
  );
}

// Backward-compatible wrapper returning raw train data.
async function getLiveTrain(trainNumber, options = {}) {
  const result = await getLiveTrainWithMeta(trainNumber, options);
  return result.value;
}

async function getRailRadarQuotaSummary() {
  return getQuotaSummary(getConfiguredApiKeys().length);
}

async function updateStationBoardCacheTtl(stationCode, ttlMs) {
  if (!stationCode) return null;
  const normalizedStationCode = stationCode.trim().toUpperCase();
  return updateCacheTtl(`station:${normalizedStationCode}`, ttlMs);
}

module.exports = {
  getLiveStationBoard,
  getLiveStationBoardWithMeta,
  getLiveTrain,
  getLiveTrainWithMeta,
  getRailRadarQuotaSummary,
  updateStationBoardCacheTtl,
  // Exported for unit testing
  requestWithApiKeyFailover,
  classifyLimitError,
};
