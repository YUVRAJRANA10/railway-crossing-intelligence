const mongoose = require("mongoose");
const QuotaState = require("../models/QuotaState");

const DEFAULT_MONTHLY_LIMIT =
  Number(process.env.RAILRADAR_MONTHLY_LIMIT_PER_KEY) > 0
    ? Number(process.env.RAILRADAR_MONTHLY_LIMIT_PER_KEY)
    : 500;

const RESET_DAY = Math.min(
  28,
  Math.max(1, Number(process.env.RAILRADAR_RESET_DAY) || 1)
);

const BUDGET_MODE_THRESHOLD = 0.2; // Enter Budget Mode at <= 20% remaining quota
const RATE_LIMIT_COOLDOWN_MS = 60 * 1000; // 60s cooldown on burst 429
const QUOTA_EXHAUSTED_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6h cooldown on quota exhaustion

// In-memory mirror so availability checks stay fast and work offline/in tests.
const memoryState = new Map();

function isDbReady() {
  return mongoose.connection && mongoose.connection.readyState === 1;
}

function slotName(keyIndex) {
  return `railradar:${keyIndex}`;
}

/**
 * Compute billing period bucket (YYYY-MM).
 * If RAILRADAR_RESET_DAY is e.g. 7, dates before the 7th belong to the previous period.
 */
function getPeriodKey(now = new Date(), resetDay = RESET_DAY) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth(); // 0-indexed
  const day = now.getUTCDate();

  if (day < resetDay) {
    const prev = new Date(Date.UTC(year, month - 1, 1));
    return `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, "0")}`;
  }

  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

function getOrCreateMemoryEntry(keyIndex, now = new Date()) {
  const slot = slotName(keyIndex);
  const periodKey = getPeriodKey(now);
  const existing = memoryState.get(slot);

  if (!existing || existing.periodKey !== periodKey) {
    const fresh = {
      keySlot: slot,
      periodKey,
      callsUsed: 0,
      monthlyLimit: DEFAULT_MONTHLY_LIMIT,
      cooldownUntil: null,
      lastStatus: null,
      lastErrorAt: null,
      lastUsedAt: null,
    };
    memoryState.set(slot, fresh);
    return fresh;
  }

  return existing;
}

/**
 * Hydrate in-memory quota state from MongoDB (safe no-op if DB is unavailable).
 */
async function syncFromDb(keyIndex, now = new Date()) {
  const entry = getOrCreateMemoryEntry(keyIndex, now);
  if (!isDbReady()) return entry;

  try {
    const periodKey = getPeriodKey(now);
    const doc = await QuotaState.findOne({ keySlot: slotName(keyIndex) }).lean();

    if (!doc) return entry;

    if (doc.periodKey !== periodKey) {
      // New billing period — reset counters cleanly.
      await QuotaState.findOneAndUpdate(
        { keySlot: slotName(keyIndex) },
        {
          $set: {
            periodKey,
            callsUsed: 0,
            monthlyLimit: DEFAULT_MONTHLY_LIMIT,
            cooldownUntil: null,
            lastStatus: null,
            lastErrorAt: null,
          },
        },
        { upsert: true }
      );
      entry.periodKey = periodKey;
      entry.callsUsed = 0;
      entry.cooldownUntil = null;
      return entry;
    }

    entry.callsUsed = Math.max(entry.callsUsed, doc.callsUsed || 0);
    entry.monthlyLimit = doc.monthlyLimit || DEFAULT_MONTHLY_LIMIT;
    entry.cooldownUntil = doc.cooldownUntil ? new Date(doc.cooldownUntil) : null;
    entry.lastStatus = doc.lastStatus ?? entry.lastStatus;
    entry.lastUsedAt = doc.lastUsedAt ? new Date(doc.lastUsedAt) : entry.lastUsedAt;
    return entry;
  } catch (err) {
    console.warn(`[quota] DB sync warning for ${slotName(keyIndex)}:`, err.message);
    return entry;
  }
}

/**
 * Check if a key slot is currently eligible (not in cooldown and not over limit).
 */
function isKeyAvailable(keyIndex, now = new Date()) {
  const entry = getOrCreateMemoryEntry(keyIndex, now);
  if (entry.cooldownUntil && now < entry.cooldownUntil) {
    return false;
  }
  return true;
}

/**
 * Pick the best available key index across all configured keys.
 * Returns the first key not in cooldown, or if all are cooling down,
 * returns the key whose cooldown expires soonest.
 */
async function pickAvailableKeyIndex(totalKeys, now = new Date()) {
  if (totalKeys <= 0) return -1;

  for (let i = 0; i < totalKeys; i += 1) {
    await syncFromDb(i, now);
  }

  for (let i = 0; i < totalKeys; i += 1) {
    if (isKeyAvailable(i, now)) {
      return i;
    }
  }

  // All keys are cooling down: choose the one recovering earliest.
  let bestIdx = 0;
  let earliest = Infinity;
  for (let i = 0; i < totalKeys; i += 1) {
    const entry = getOrCreateMemoryEntry(i, now);
    const cd = entry.cooldownUntil ? entry.cooldownUntil.getTime() : 0;
    if (cd < earliest) {
      earliest = cd;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Record an outbound RailRadar call and update cooldown if rate-limited/exhausted.
 */
async function recordApiCall(
  keyIndex,
  status,
  { isRateLimit = false, isQuotaExhausted = false, now = new Date() } = {}
) {
  const entry = getOrCreateMemoryEntry(keyIndex, now);
  const periodKey = getPeriodKey(now);

  entry.callsUsed += 1;
  entry.lastStatus = status ?? null;
  entry.lastUsedAt = now;

  let newCooldown = entry.cooldownUntil;
  if (isQuotaExhausted) {
    newCooldown = new Date(now.getTime() + QUOTA_EXHAUSTED_COOLDOWN_MS);
    entry.cooldownUntil = newCooldown;
    entry.lastErrorAt = now;
  } else if (isRateLimit) {
    newCooldown = new Date(now.getTime() + RATE_LIMIT_COOLDOWN_MS);
    entry.cooldownUntil = newCooldown;
    entry.lastErrorAt = now;
  } else if (status >= 200 && status < 300) {
    // Successful response clears any stale cooldown on this slot.
    newCooldown = null;
    entry.cooldownUntil = null;
  }

  if (!isDbReady()) return entry;

  try {
    const update = {
      $inc: { callsUsed: 1 },
      $set: {
        periodKey,
        monthlyLimit: DEFAULT_MONTHLY_LIMIT,
        lastStatus: status ?? null,
        lastUsedAt: now,
        cooldownUntil: newCooldown,
      },
    };
    if (isQuotaExhausted || isRateLimit) {
      update.$set.lastErrorAt = now;
    }

    await QuotaState.findOneAndUpdate({ keySlot: slotName(keyIndex) }, update, {
      upsert: true,
      setDefaultsOnInsert: true,
    });
  } catch (err) {
    console.warn(`[quota] DB record warning for ${slotName(keyIndex)}:`, err.message);
  }

  return entry;
}

/**
 * Return quota usage summary across configured keys (contains ZERO secrets).
 */
async function getQuotaSummary(totalKeys, now = new Date()) {
  const keys = [];
  let totalCallsUsed = 0;
  let totalLimit = Math.max(0, totalKeys) * DEFAULT_MONTHLY_LIMIT;

  for (let i = 0; i < totalKeys; i += 1) {
    const entry = await syncFromDb(i, now);
    const inCooldown = Boolean(entry.cooldownUntil && now < entry.cooldownUntil);
    totalCallsUsed += entry.callsUsed;

    keys.push({
      slot: entry.keySlot,
      callsUsed: entry.callsUsed,
      monthlyLimit: entry.monthlyLimit,
      inCooldown,
      cooldownUntil: inCooldown ? entry.cooldownUntil.toISOString() : null,
      lastStatus: entry.lastStatus,
    });
  }

  const remaining = Math.max(0, totalLimit - totalCallsUsed);
  const remainingRatio = totalLimit > 0 ? remaining / totalLimit : 0;
  const budgetMode = totalKeys > 0 && remainingRatio <= BUDGET_MODE_THRESHOLD;

  return {
    periodKey: getPeriodKey(now),
    totalCallsUsed,
    totalLimit,
    remaining,
    remainingRatio: Number(remainingRatio.toFixed(3)),
    budgetMode,
    keys,
  };
}

/** Reset helper for unit tests. */
function __resetMemoryQuota() {
  memoryState.clear();
}

module.exports = {
  DEFAULT_MONTHLY_LIMIT,
  BUDGET_MODE_THRESHOLD,
  RATE_LIMIT_COOLDOWN_MS,
  QUOTA_EXHAUSTED_COOLDOWN_MS,
  getPeriodKey,
  isKeyAvailable,
  pickAvailableKeyIndex,
  recordApiCall,
  getQuotaSummary,
  __resetMemoryQuota,
};
