const mongoose = require("mongoose");
const ApiCache = require("../models/ApiCache");

const DEFAULT_STALE_WINDOW_MS = 2 * 60 * 60 * 1000; // Retain stale snapshots up to 2h for SWR fallback

const l1Cache = new Map();
const pendingRequests = new Map();

function isDbReady() {
  return mongoose.connection && mongoose.connection.readyState === 1;
}

function normalizeEntry(entry) {
  if (!entry) return null;
  const fetchedAt = entry.fetchedAt instanceof Date ? entry.fetchedAt : new Date(entry.fetchedAt);
  const freshUntil = entry.freshUntil instanceof Date ? entry.freshUntil : new Date(entry.freshUntil);
  const staleUntil = entry.staleUntil instanceof Date ? entry.staleUntil : new Date(entry.staleUntil);
  return {
    value: entry.value,
    fetchedAt,
    freshUntil,
    staleUntil,
    ttlMs: entry.ttlMs || Math.max(0, freshUntil.getTime() - fetchedAt.getTime()),
  };
}

function isFresh(entry, nowMs = Date.now()) {
  return Boolean(entry && nowMs <= entry.freshUntil.getTime());
}

function isUsableStale(entry, nowMs = Date.now()) {
  return Boolean(entry && nowMs <= entry.staleUntil.getTime());
}

function getCacheEntry(key) {
  const entry = l1Cache.get(key);
  if (!entry) return null;
  if (!isUsableStale(entry)) {
    l1Cache.delete(key);
    return null;
  }
  return entry;
}

function getCache(key) {
  const entry = getCacheEntry(key);
  if (!entry || !isFresh(entry)) {
    return null;
  }
  return entry.value;
}

function setL1(key, value, ttlMs, { fetchedAt = new Date(), staleWindowMs = DEFAULT_STALE_WINDOW_MS } = {}) {
  const freshUntil = new Date(fetchedAt.getTime() + Math.max(0, ttlMs));
  const staleUntil = new Date(Math.max(freshUntil.getTime(), fetchedAt.getTime() + staleWindowMs));
  const entry = { value, fetchedAt, freshUntil, staleUntil, ttlMs };
  l1Cache.set(key, entry);
  return entry;
}

async function persistL2(key, entry) {
  if (!isDbReady()) return;
  try {
    await ApiCache.findOneAndUpdate(
      { key },
      {
        $set: {
          value: entry.value,
          fetchedAt: entry.fetchedAt,
          freshUntil: entry.freshUntil,
          staleUntil: entry.staleUntil,
          ttlMs: entry.ttlMs,
        },
      },
      { upsert: true }
    );
  } catch (err) {
    console.warn(`[cache] L2 persist warning for ${key}:`, err.message);
  }
}

async function readL2(key) {
  if (!isDbReady()) return null;
  try {
    const doc = await ApiCache.findOne({ key }).lean();
    if (!doc) return null;
    const entry = normalizeEntry(doc);
    if (!isUsableStale(entry)) {
      return null;
    }
    // Warm L1 so subsequent reads stay in memory.
    l1Cache.set(key, entry);
    return entry;
  } catch (err) {
    console.warn(`[cache] L2 read warning for ${key}:`, err.message);
    return null;
  }
}

function setCache(key, value, ttlMs, options = {}) {
  const entry = setL1(key, value, ttlMs, options);
  // Fire-and-forget L2 persistence (do not block callers).
  persistL2(key, entry);
  return entry;
}

/**
 * Adjust the freshUntil/ttlMs of an existing cached entry after adaptive TTL is calculated.
 */
async function updateCacheTtl(key, ttlMs, options = {}) {
  const entry = getCacheEntry(key);
  if (!entry) return null;
  const staleWindowMs = options.staleWindowMs ?? DEFAULT_STALE_WINDOW_MS;
  const freshUntil = new Date(entry.fetchedAt.getTime() + Math.max(0, ttlMs));
  const staleUntil = new Date(Math.max(freshUntil.getTime(), entry.fetchedAt.getTime() + staleWindowMs));
  const updated = {
    ...entry,
    freshUntil,
    staleUntil,
    ttlMs,
  };
  l1Cache.set(key, updated);
  await persistL2(key, updated);
  return updated;
}

function deleteCache(key) {
  l1Cache.delete(key);
  if (isDbReady()) {
    ApiCache.deleteOne({ key }).catch(() => {});
  }
}

function buildMeta(entry, source, isStale, nowMs = Date.now()) {
  return {
    value: entry.value,
    fetchedAt: entry.fetchedAt,
    freshUntil: entry.freshUntil,
    ttlMs: entry.ttlMs,
    source,
    isStale,
    ageMs: Math.max(0, nowMs - entry.fetchedAt.getTime()),
  };
}

/**
 * L1 + L2 cache lookup with in-flight deduplication and stale-while-revalidate fallback.
 *
 * `ttlOrResolver` can be a number (ms) or a function `(data) => ttlMs`.
 */
async function getOrFetchWithMeta(key, fetchFunction, ttlOrResolver, options = {}) {
  const {
    forceRefresh = false,
    allowStaleFallback = true,
    staleWindowMs = DEFAULT_STALE_WINDOW_MS,
  } = options;

  const nowMs = Date.now();

  // 1. Check L1 in-memory cache
  let staleCandidate = getCacheEntry(key);
  if (!forceRefresh && staleCandidate && isFresh(staleCandidate, nowMs)) {
    console.log(`CACHE HIT (L1): ${key}`);
    return buildMeta(staleCandidate, "l1_cache", false, nowMs);
  }

  // 2. Check L2 persistent MongoDB cache (survives restarts/deploys)
  if (!forceRefresh && (!staleCandidate || !isFresh(staleCandidate, nowMs))) {
    const l2Entry = await readL2(key);
    if (l2Entry) {
      staleCandidate = l2Entry;
      if (isFresh(l2Entry, nowMs)) {
        console.log(`CACHE HIT (L2): ${key}`);
        return buildMeta(l2Entry, "l2_cache", false, nowMs);
      }
    }
  }

  // 3. Deduplicate concurrent in-flight fetches
  if (pendingRequests.has(key)) {
    console.log(`REQUEST DEDUP: ${key}`);
    const entry = await pendingRequests.get(key);
    return buildMeta(entry, "dedup", false, Date.now());
  }

  // 4. Fetch fresh data
  console.log(`CACHE MISS: ${key}`);
  const fetchPromise = Promise.resolve()
    .then(() => fetchFunction())
    .then(async (data) => {
      const ttlMs =
        typeof ttlOrResolver === "function"
          ? Math.max(0, Number(ttlOrResolver(data)) || 0)
          : Math.max(0, Number(ttlOrResolver) || 0);

      const entry = setL1(key, data, ttlMs, {
        fetchedAt: new Date(),
        staleWindowMs,
      });
      await persistL2(key, entry);
      return entry;
    })
    .finally(() => {
      pendingRequests.delete(key);
    });

  pendingRequests.set(key, fetchPromise);

  try {
    const entry = await fetchPromise;
    return buildMeta(entry, "fresh", false, Date.now());
  } catch (error) {
    // 5. SWR fallback: serve last known snapshot if still within stale window
    if (allowStaleFallback && staleCandidate && isUsableStale(staleCandidate, Date.now())) {
      console.warn(
        `STALE FALLBACK (${error.status || "error"}): serving cached ${key} (${Math.round(
          (Date.now() - staleCandidate.fetchedAt.getTime()) / 60000
        )} min old)`
      );
      return buildMeta(staleCandidate, "stale_fallback", true, Date.now());
    }
    throw error;
  }
}

async function getOrFetch(key, fetchFunction, ttlMs, options = {}) {
  const result = await getOrFetchWithMeta(key, fetchFunction, ttlMs, options);
  return result.value;
}

/** Reset helper for unit tests. */
function __resetMemoryCache() {
  l1Cache.clear();
  pendingRequests.clear();
}

module.exports = {
  DEFAULT_STALE_WINDOW_MS,
  getCache,
  setCache,
  updateCacheTtl,
  deleteCache,
  getOrFetch,
  getOrFetchWithMeta,
  __resetMemoryCache,
};
