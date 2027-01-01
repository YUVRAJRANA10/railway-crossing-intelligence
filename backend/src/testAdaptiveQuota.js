const test = require("node:test");
const assert = require("node:assert/strict");

const {
  STATION_TTL,
  TRAIN_TTL,
  analyzeBoardItem,
  shouldFetchLiveTrain,
  computeStationBoardTtl,
} = require("./services/adaptiveTtl.service");

const {
  getOrFetchWithMeta,
  updateCacheTtl,
  __resetMemoryCache,
} = require("./services/cache.service");

const {
  getPeriodKey,
  isKeyAvailable,
  pickAvailableKeyIndex,
  recordApiCall,
  getQuotaSummary,
  __resetMemoryQuota,
} = require("./services/quota.service");

const {
  requestWithApiKeyFailover,
  classifyLimitError,
} = require("./services/railRadar.service");

function withTempEnv(vars, fn) {
  const previous = {};
  for (const [k, v] of Object.entries(vars)) {
    previous[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const [k, v] of Object.entries(previous)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    });
}

// ─── Adaptive TTL tests ──────────────────────────────────────────────────────

test("computeStationBoardTtl returns empty, far, approaching, and imminent bands", () => {
  const now = new Date("2026-12-31T10:00:00.000Z");

  assert.deepEqual(computeStationBoardTtl([], now), {
    tier: "empty",
    ttlMs: STATION_TTL.EMPTY,
  });

  const farTrain = [
    { estimatedArrival: "2026-12-31T11:15:00.000Z" }, // 75 min away
  ];
  assert.deepEqual(computeStationBoardTtl(farTrain, now), {
    tier: "far",
    ttlMs: STATION_TTL.FAR,
  });

  const approachingTrain = [
    { estimatedArrival: "2026-12-31T10:30:00.000Z" }, // 30 min away
  ];
  assert.deepEqual(computeStationBoardTtl(approachingTrain, now), {
    tier: "approaching",
    ttlMs: STATION_TTL.APPROACHING,
  });

  const imminentTrain = [
    { estimatedArrival: "2026-12-31T10:10:00.000Z" }, // 10 min away
  ];
  assert.deepEqual(computeStationBoardTtl(imminentTrain, now), {
    tier: "imminent",
    ttlMs: STATION_TTL.IMMINENT,
  });

  // Budget mode doubles TTL (capped at 60 min)
  const emptyBudget = computeStationBoardTtl([], now, { budgetMode: true });
  assert.equal(emptyBudget.tier, "empty");
  assert.equal(emptyBudget.ttlMs, 60 * 60 * 1000);

  const imminentBudget = computeStationBoardTtl(imminentTrain, now, { budgetMode: true });
  assert.equal(imminentBudget.ttlMs, STATION_TTL.IMMINENT * 2);
});

// ─── Selective getLiveTrain decision tests ───────────────────────────────────

test("shouldFetchLiveTrain skips far trains with live ETA and fetches imminent trains", () => {
  const now = new Date("2026-12-31T10:00:00.000Z");

  // Far train (80 min away) with board live ETA → NO extra API call!
  const farWithLive = {
    train: { number: "12011", name: "Shatabdi" },
    stop: { sequence: 5, arrival: "2026-12-31T11:10:00.000Z" },
    live: { expectedArrivalTime: "2026-12-31T11:20:00.000Z", delayMinutes: 10, type: "running" },
  };
  const farDecision = shouldFetchLiveTrain(farWithLive, now);
  assert.equal(farDecision.fetch, false);
  assert.equal(farDecision.reason, "board_live_sufficient");

  // Imminent train (15 min away) → FETCH authoritative live data with short TTL
  const imminent = {
    train: { number: "12012", name: "Passenger" },
    stop: { sequence: 3, arrival: "2026-12-31T10:15:00.000Z" },
    live: { expectedArrivalTime: "2026-12-31T10:15:00.000Z", delayMinutes: 0, type: "running" },
  };
  const immDecision = shouldFetchLiveTrain(imminent, now);
  assert.equal(immDecision.fetch, true);
  assert.equal(immDecision.reason, "imminent_train");
  assert.equal(immDecision.ttlMs, TRAIN_TTL.IMMINENT);

  // Approaching train (20 min away) → FETCH with 7-min TTL (aligned with board)
  const approaching = {
    train: { number: "15011", name: "Express" },
    stop: { sequence: 3, arrival: "2026-12-31T10:20:00.000Z" },
    live: { expectedArrivalTime: "2026-12-31T10:20:00.000Z", delayMinutes: 0, type: "running" },
  };
  const appDecision = shouldFetchLiveTrain(approaching, now);
  assert.equal(appDecision.fetch, true);
  assert.equal(appDecision.reason, "approaching_train");
  assert.equal(appDecision.ttlMs, TRAIN_TTL.APPROACHING);

  // NOT-STARTED approaching train → 10-min TTL instead of hammering every 3 min
  const notStarted = {
    train: { number: "74991", name: "DEMU" },
    stop: { sequence: 2, arrival: "2026-12-31T10:20:00.000Z" },
    live: { expectedArrivalTime: "2026-12-31T10:20:00.000Z", delayMinutes: 0, type: "not-started" },
  };
  const nsDecision = shouldFetchLiveTrain(notStarted, now);
  assert.equal(nsDecision.fetch, true);
  assert.equal(nsDecision.reason, "not_started_approaching");
  assert.equal(nsDecision.ttlMs, TRAIN_TTL.NOT_STARTED);

  // Mid-range train (40 min away) missing live data → FETCH live ETA
  const missingLive = {
    train: { number: "14507", name: "Express" },
    stop: { sequence: 8, arrival: "2026-12-31T10:40:00.000Z" },
    live: {},
  };
  const missingDecision = shouldFetchLiveTrain(missingLive, now);
  assert.equal(missingDecision.fetch, true);
  assert.equal(missingDecision.reason, "missing_live_eta");
  assert.equal(missingDecision.ttlMs, TRAIN_TTL.MISSING_LIVE);

  // Budget mode skips live train call when board already provides live ETA
  const budgetDecision = shouldFetchLiveTrain(imminent, now, { budgetMode: true });
  assert.equal(budgetDecision.fetch, false);
  assert.equal(budgetDecision.reason, "budget_mode_board_only");

  // Cancelled train on board → NEVER spend an extra call
  const cancelled = {
    train: { number: "19999", name: "Cancelled" },
    stop: { sequence: 2, arrival: "2026-12-31T10:05:00.000Z" },
    live: { type: "cancelled" },
  };
  const cancelDecision = shouldFetchLiveTrain(cancelled, now);
  assert.equal(cancelDecision.fetch, false);
  assert.equal(cancelDecision.reason, "board_cancelled");
});

test("analyzeBoardItem extracts live ETA and detects cancelled/passed trains", () => {
  const now = new Date("2026-12-31T10:00:00.000Z");

  const running = {
    train: { number: "12345", name: "Mail" },
    stop: { sequence: 4, arrival: "2026-12-31T10:30:00.000Z" },
    live: { expectedArrivalTime: "2026-12-31T10:42:00.000Z", delayMinutes: 12, type: "running" },
  };
  const res = analyzeBoardItem(running, "LLU", now);
  assert.equal(res.affectsCrossing, true);
  assert.equal(res.arrivalInfo.source, "expected");
  assert.equal(res.arrivalInfo.arrivalTime.toISOString(), "2026-12-31T10:42:00.000Z");

  const passed = {
    train: { number: "12346", name: "Passed" },
    stop: { sequence: 4, arrival: "2026-12-31T09:30:00.000Z" },
    live: { type: "departed" },
  };
  assert.equal(analyzeBoardItem(passed, "LLU", now).affectsCrossing, false);
});

// ─── Cache SWR + dedup + TTL adjustment tests ────────────────────────────────

test("cache.service serves fresh hits, deduplicates bursts, and falls back to stale data on error", async () => {
  __resetMemoryCache();
  let calls = 0;

  // Burst of 5 concurrent requests → only 1 underlying fetch
  const results = await Promise.all(
    Array.from({ length: 5 }, () =>
      getOrFetchWithMeta(
        "station:LLU",
        async () => {
          calls += 1;
          await new Promise((r) => setTimeout(r, 10));
          return { station: { code: "LLU" }, trains: [1, 2] };
        },
        50
      )
    )
  );
  assert.equal(calls, 1);
  assert.equal(results.filter((r) => r.source === "fresh").length, 1);
  assert.equal(results.filter((r) => r.source === "dedup").length, 4);

  // Immediately after → L1 cache hit (0 new calls)
  const cached = await getOrFetchWithMeta(
    "station:LLU",
    async () => {
      calls += 1;
      return { station: { code: "LLU" }, trains: [3] };
    },
    50
  );
  assert.equal(calls, 1);
  assert.equal(cached.source, "l1_cache");
  assert.equal(cached.isStale, false);

  // Wait for freshness to expire, then simulate RailRadar failure → SWR stale fallback
  await new Promise((r) => setTimeout(r, 65));
  const fallback = await getOrFetchWithMeta(
    "station:LLU",
    async () => {
      calls += 1;
      const err = new Error("RailRadar API returned 429");
      err.status = 429;
      throw err;
    },
    50
  );
  assert.equal(calls, 2);
  assert.equal(fallback.source, "stale_fallback");
  assert.equal(fallback.isStale, true);
  assert.deepEqual(fallback.value.trains, [1, 2]);

  // Dynamic TTL update extends freshness window cleanly
  await updateCacheTtl("station:LLU", 5000);
  const refreshed = await getOrFetchWithMeta(
    "station:LLU",
    async () => {
      calls += 1;
      return { trains: [9] };
    },
    50
  );
  assert.equal(calls, 2);
  assert.equal(refreshed.source, "l1_cache");
});

// ─── Quota ledger & self-healing failover tests ──────────────────────────────

test("quota.service tracks calls, periods, cooldowns, and budget mode", async () => {
  __resetMemoryQuota();

  assert.equal(getPeriodKey(new Date("2026-12-31T00:00:00Z"), 1), "2026-12");
  assert.equal(getPeriodKey(new Date("2027-01-05T00:00:00Z"), 7), "2026-12");
  assert.equal(getPeriodKey(new Date("2027-01-07T00:00:00Z"), 7), "2027-01");

  await recordApiCall(0, 429, { isRateLimit: true, now: new Date("2026-12-31T10:00:00Z") });
  assert.equal(isKeyAvailable(0, new Date("2026-12-31T10:00:30Z")), false);
  // Cooldown expires after 60s → self-heals!
  assert.equal(isKeyAvailable(0, new Date("2026-12-31T10:01:05Z")), true);

  const picked = await pickAvailableKeyIndex(2, new Date("2026-12-31T10:00:30Z"));
  assert.equal(picked, 1);

  const summary = await getQuotaSummary(2, new Date("2026-12-31T10:00:30Z"));
  assert.equal(summary.totalCallsUsed, 1);
  assert.equal(summary.totalLimit, 1000);
  assert.equal(summary.budgetMode, false);
});

test("requestWithApiKeyFailover rotates on 429/quota 403 and does NOT rotate on 500", async () => {
  await withTempEnv(
    { RAILRADAR_API_KEY: "primary-test", RAILRADAR_BACKUP_API_KEY: "backup-test" },
    async () => {
      __resetMemoryQuota();

      // 1. Primary returns 429 → automatically fails over to backup and succeeds
      const usedKeys1 = [];
      const res1 = await requestWithApiKeyFailover(async (apiKey) => {
        usedKeys1.push(apiKey);
        if (apiKey === "primary-test") {
          const err = new Error("Too many requests");
          err.response = { status: 429, data: { error: "rate limit exceeded" } };
          throw err;
        }
        return { status: 200, data: { ok: true } };
      });
      assert.equal(res1.status, 200);
      assert.deepEqual(usedKeys1, ["primary-test", "backup-test"]);

      // 2. Non-quota 500 does NOT trigger rotation
      __resetMemoryQuota();
      const usedKeys2 = [];
      await assert.rejects(
        () =>
          requestWithApiKeyFailover(async (apiKey) => {
            usedKeys2.push(apiKey);
            const err = new Error("Server error");
            err.response = { status: 500, data: { error: "internal error" } };
            throw err;
          }),
        /Server error/
      );
      assert.deepEqual(usedKeys2, ["primary-test"]);

      // 3. Three-key failover: primary & backup 1 hit 429 → succeeds on backup 2
      __resetMemoryQuota();
      await withTempEnv(
        { RAILRADAR_BACKUP_API_KEY_2: "backup-test-2" },
        async () => {
          const usedKeys3 = [];
          const res3 = await requestWithApiKeyFailover(async (apiKey) => {
            usedKeys3.push(apiKey);
            if (apiKey !== "backup-test-2") {
              const err = new Error("Too many requests");
              err.response = { status: 429, data: { error: "rate limit exceeded" } };
              throw err;
            }
            return { status: 200, data: { ok: true } };
          });
          assert.equal(res3.status, 200);
          assert.deepEqual(usedKeys3, ["primary-test", "backup-test", "backup-test-2"]);
        }
      );

      // 4. classifyLimitError distinguishes quota 403 vs plain 403
      assert.deepEqual(
        classifyLimitError({ response: { status: 403, data: { message: "Monthly quota exhausted" } } }),
        { isQuotaExhausted: true, isRateLimit: false }
      );
      assert.deepEqual(
        classifyLimitError({ response: { status: 403, data: { message: "Invalid API key" } } }),
        { isQuotaExhausted: false, isRateLimit: false }
      );
    }
  );
});

test("mergeClosureWindows does not mutate original train closure windows", () => {
  const { mergeClosureWindows } = require("./services/closure.service");
  const w1 = {
    start: new Date("2027-01-01T09:09:00.000Z"), // 2:39 PM IST
    end: new Date("2027-01-01T09:21:00.000Z"),   // 2:51 PM IST
  };
  const w2 = {
    start: new Date("2027-01-01T09:12:00.000Z"), // 2:42 PM IST
    end: new Date("2027-01-01T09:24:00.000Z"),   // 2:54 PM IST
  };
  const merged = mergeClosureWindows([w1, w2]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].start.toISOString(), "2027-01-01T09:09:00.000Z");
  assert.equal(merged[0].end.toISOString(), "2027-01-01T09:24:00.000Z");
  // Original individual train window w1 must stay intact!
  assert.equal(w1.end.toISOString(), "2027-01-01T09:21:00.000Z");
});
