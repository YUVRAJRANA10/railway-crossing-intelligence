const test = require("node:test");
const assert = require("node:assert");

// In-memory mock database for PredictionCycle
let mockCycles = [];
let idCounter = 1;

const mockPredictionCycleModel = {
  findOne: async (query) => {
    return mockCycles.find((c) => {
      if (query.crossingId && String(c.crossingId) !== String(query.crossingId)) return false;
      if (query.isActive !== undefined && c.isActive !== query.isActive) return false;
      if (query.cycleId && c.cycleId !== query.cycleId) return false;
      return true;
    }) || null;
  },

  findOneAndUpdate: async (query, update, options) => {
    let cycle = mockCycles.find((c) => c.cycleId === query.cycleId);

    if (!cycle && options && options.upsert) {
      const setOnInsert = update.$setOnInsert || {};
      const setFields = update.$set || {};
      cycle = {
        _id: `id_${idCounter++}`,
        cycleId: query.cycleId,
        crossingId: setOnInsert.crossingId || setFields.crossingId,
        state: setOnInsert.state || setFields.state || "OPEN",
        isActive: setOnInsert.isActive !== undefined ? setOnInsert.isActive : (setFields.isActive !== undefined ? setFields.isActive : true),
        closureStart: setFields.closureStart || null,
        closureEnd: setFields.closureEnd || null,
        trainNumber: setFields.trainNumber || null,
        save: async function () { return this; }
      };
      mockCycles.push(cycle);
      return cycle;
    }

    if (cycle && update.$set) {
      Object.assign(cycle, update.$set);
    }

    return cycle;
  },

  updateMany: async (query, update) => {
    let matchedCount = 0;
    mockCycles.forEach((c) => {
      let match = true;
      if (query.crossingId && String(c.crossingId) !== String(query.crossingId)) match = false;
      if (query._id && query._id.$ne && String(c._id) === String(query._id.$ne)) match = false;
      if (query.isActive !== undefined && c.isActive !== query.isActive) match = false;

      if (match && update.$set) {
        Object.assign(c, update.$set);
        matchedCount++;
      }
    });
    return { matchedCount };
  }
};

// Inject mock into require cache before loading service
require.cache[require.resolve("./models/PredictionCycle")] = {
  exports: mockPredictionCycleModel
};

const {
  getActiveCycle,
  syncPredictionCycle
} = require("./services/predictionCycle.service");

// Reset helper before each test block
function resetDb() {
  mockCycles = [];
  idCounter = 1;
}

test("Scenario 1: getActiveCycle initializes stable OPEN cycle when none exists", async () => {
  resetDb();
  const crossingId = "crossing_110";

  const cycle = await getActiveCycle(crossingId);
  assert.ok(cycle, "Cycle should be returned");
  assert.strictEqual(cycle.state, "OPEN");
  assert.strictEqual(cycle.isActive, true);
  assert.strictEqual(cycle.cycleId, "cycle_crossing_110_open_init");

  // Calling again returns the exact same active cycle
  const cycle2 = await getActiveCycle(crossingId);
  assert.strictEqual(cycle2.cycleId, cycle.cycleId);
  assert.strictEqual(mockCycles.length, 1);
});

test("Scenario 2: syncPredictionCycle preserves cycle stability on identical OPEN state", async () => {
  resetDb();
  const crossingId = "crossing_110";
  const now = new Date("2026-11-15T10:00:00.000Z");

  const res1 = await syncPredictionCycle(crossingId, { activeClosure: null, now });
  assert.strictEqual(res1.transitioned, false);
  assert.strictEqual(res1.cycle.state, "OPEN");

  // Call again with no active closure
  const res2 = await syncPredictionCycle(crossingId, { activeClosure: null, now: new Date("2026-11-15T10:01:00.000Z") });
  assert.strictEqual(res2.transitioned, false);
  assert.strictEqual(res2.cycle.cycleId, res1.cycle.cycleId, "Cycle ID must remain identical");
  assert.strictEqual(mockCycles.length, 1);
});

test("Scenario 3: Transition from OPEN to CLOSED creates new cycle and deactivates old", async () => {
  resetDb();
  const crossingId = "crossing_110";
  const now = new Date("2026-11-15T10:05:00.000Z");

  // Initial OPEN
  const openRes = await syncPredictionCycle(crossingId, { activeClosure: null, now });
  const openCycleId = openRes.cycle.cycleId;

  // Active closure arrives: now is inside window [10:00, 10:12]
  const activeClosure = {
    start: new Date("2026-11-15T10:00:00.000Z"),
    end: new Date("2026-11-15T10:12:00.000Z")
  };

  const closedRes = await syncPredictionCycle(crossingId, {
    activeClosure,
    trainNumber: "12011",
    now
  });

  assert.strictEqual(closedRes.transitioned, true, "Must flag transition");
  assert.strictEqual(closedRes.previousCycleId, openCycleId);
  assert.strictEqual(closedRes.cycle.state, "CLOSED");
  assert.strictEqual(closedRes.cycle.isActive, true);
  assert.strictEqual(closedRes.cycle.trainNumber, "12011");

  // Old cycle must now be inactive
  const oldCycle = mockCycles.find((c) => c.cycleId === openCycleId);
  assert.ok(oldCycle);
  assert.strictEqual(oldCycle.isActive, false, "Previous cycle must be deactivated");
});

test("Scenario 4: Stable CLOSED state allows ETA adjustments without cycle reset", async () => {
  resetDb();
  const crossingId = "crossing_110";
  const now = new Date("2026-11-15T10:05:00.000Z");

  const closureInitial = {
    start: new Date("2026-11-15T10:00:00.000Z"),
    end: new Date("2026-11-15T10:12:00.000Z")
  };

  const firstClosed = await syncPredictionCycle(crossingId, {
    activeClosure: closureInitial,
    trainNumber: "12011",
    now
  });
  const closedCycleId = firstClosed.cycle.cycleId;

  // Train is delayed 3 minutes: window extended to 10:15
  const closureExtended = {
    start: new Date("2026-11-15T10:00:00.000Z"),
    end: new Date("2026-11-15T10:15:00.000Z")
  };

  const secondClosed = await syncPredictionCycle(crossingId, {
    activeClosure: closureExtended,
    trainNumber: "12011",
    now: new Date("2026-11-15T10:06:00.000Z")
  });

  assert.strictEqual(secondClosed.transitioned, false, "Must not transition cycle on ETA adjustment");
  assert.strictEqual(secondClosed.cycle.cycleId, closedCycleId, "CycleId must remain stable");
  assert.strictEqual(secondClosed.cycle.closureEnd.toISOString(), "2026-11-15T10:15:00.000Z");
});

test("Scenario 5: Transition from CLOSED to OPEN creates new cycle and deactivates CLOSED", async () => {
  resetDb();
  const crossingId = "crossing_110";

  // Active closure
  const closedRes = await syncPredictionCycle(crossingId, {
    activeClosure: {
      start: new Date("2026-11-15T10:00:00.000Z"),
      end: new Date("2026-11-15T10:12:00.000Z")
    },
    trainNumber: "12011",
    now: new Date("2026-11-15T10:05:00.000Z")
  });
  const closedCycleId = closedRes.cycle.cycleId;

  // Time moves to 10:13: window has passed, gate is now OPEN
  const openRes = await syncPredictionCycle(crossingId, {
    activeClosure: null,
    now: new Date("2026-11-15T10:13:00.000Z")
  });

  assert.strictEqual(openRes.transitioned, true, "Must flag transition to OPEN");
  assert.strictEqual(openRes.previousCycleId, closedCycleId);
  assert.strictEqual(openRes.cycle.state, "OPEN");
  assert.strictEqual(openRes.cycle.isActive, true);

  // Closed cycle is deactivated
  const oldClosed = mockCycles.find((c) => c.cycleId === closedCycleId);
  assert.strictEqual(oldClosed.isActive, false);
});

test("Scenario 6: Report cycle isolation and single active report per user", () => {
  // Simulate report storage with compound key { crossingId, predictionCycleId, reporterId }
  const reports = new Map();

  function upsertReport(crossingId, predictionCycleId, reporterId, type) {
    const key = `${crossingId}:${predictionCycleId}:${reporterId}`;
    reports.set(key, { crossingId, predictionCycleId, reporterId, type });
  }

  function getCounts(crossingId, predictionCycleId) {
    let down = 0;
    let open = 0;
    for (const r of reports.values()) {
      if (r.crossingId === crossingId && r.predictionCycleId === predictionCycleId) {
        if (r.type === "down") down++;
        if (r.type === "open") open++;
      }
    }
    return { down, open };
  }

  const crossing = "crossing_110";
  const cycle1 = "cycle_open_1";
  const cycle2 = "cycle_closed_2";

  // User A votes "down" in cycle 1
  upsertReport(crossing, cycle1, "userA", "down");
  assert.deepStrictEqual(getCounts(crossing, cycle1), { down: 1, open: 0 });

  // User A changes vote to "open" in cycle 1 (updates, does not duplicate)
  upsertReport(crossing, cycle1, "userA", "open");
  assert.deepStrictEqual(getCounts(crossing, cycle1), { down: 0, open: 1 });

  // User B votes "open" in cycle 1
  upsertReport(crossing, cycle1, "userB", "open");
  assert.deepStrictEqual(getCounts(crossing, cycle1), { down: 0, open: 2 });

  // When cycle transitions to cycle 2, active counts for cycle 2 start at 0
  assert.deepStrictEqual(getCounts(crossing, cycle2), { down: 0, open: 0 });

  // User A votes "down" in cycle 2
  upsertReport(crossing, cycle2, "userA", "down");
  assert.deepStrictEqual(getCounts(crossing, cycle2), { down: 1, open: 0 });

  // Old reports from cycle 1 are still preserved historically
  assert.deepStrictEqual(getCounts(crossing, cycle1), { down: 0, open: 2 });
});

test("Scenario 7: Conflict detection threshold logic (5 opposing votes)", () => {
  const THRESHOLD = 5;

  function evaluateDiscrepancy(predictedState, counts) {
    const hasDiscrepancy =
      (predictedState === "OPEN" && counts.down >= THRESHOLD) ||
      (predictedState === "CLOSED" && counts.open >= THRESHOLD);

    return {
      hasDiscrepancy,
      discrepancyType: hasDiscrepancy
        ? predictedState === "OPEN"
          ? "COMMUNITY_REPORTS_CLOSED"
          : "COMMUNITY_REPORTS_OPEN"
        : null
    };
  }

  // Under threshold: no discrepancy
  assert.strictEqual(evaluateDiscrepancy("OPEN", { down: 4, open: 10 }).hasDiscrepancy, false);
  assert.strictEqual(evaluateDiscrepancy("CLOSED", { down: 10, open: 4 }).hasDiscrepancy, false);

  // Exact threshold on opposing vote: discrepancy triggered
  const discOpen = evaluateDiscrepancy("OPEN", { down: 5, open: 0 });
  assert.strictEqual(discOpen.hasDiscrepancy, true);
  assert.strictEqual(discOpen.discrepancyType, "COMMUNITY_REPORTS_CLOSED");

  const discClosed = evaluateDiscrepancy("CLOSED", { down: 2, open: 5 });
  assert.strictEqual(discClosed.hasDiscrepancy, true);
  assert.strictEqual(discClosed.discrepancyType, "COMMUNITY_REPORTS_OPEN");

  // Supporting votes alone do not trigger discrepancy
  assert.strictEqual(evaluateDiscrepancy("OPEN", { down: 0, open: 50 }).hasDiscrepancy, false);
  assert.strictEqual(evaluateDiscrepancy("CLOSED", { down: 50, open: 0 }).hasDiscrepancy, false);
});

