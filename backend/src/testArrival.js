const test = require("node:test");
const assert = require("node:assert");

const {
  selectCrossingArrival,
  analyzeTrainForCrossing,
  parseTimestamp,
  isTrainCancelled,
  isTrainDiverted,
} = require("./services/crossing.service");

const {
  calculateClosureWindow,
  mergeClosureWindows,
} = require("./services/closure.service");

test("Scenario 1: On-time train (delayArrival = 0)", () => {
  const crossing = {
    stationCode: "LLU",
    scheduledArrival: "2026-11-15T14:00:00.000Z",
    delayArrival: 0,
  };

  const result = selectCrossingArrival(crossing);
  assert.ok(result, "Expected an arrival selection result");
  assert.strictEqual(result.source, "delay_calculated");
  assert.strictEqual(
    result.arrivalTime.toISOString(),
    "2026-11-15T14:00:00.000Z"
  );

  const closure = calculateClosureWindow(result.arrivalTime);
  assert.ok(closure);
  assert.strictEqual(
    closure.start.toISOString(),
    "2026-11-15T13:50:00.000Z",
    "Should close 10 min before arrival"
  );
  assert.strictEqual(
    closure.end.toISOString(),
    "2026-11-15T14:02:00.000Z",
    "Should clear 2 min after arrival"
  );
});

test("Scenario 2: Delayed train (delayArrival = 45 min)", () => {
  const crossing = {
    stationCode: "LLU",
    scheduledArrival: "2026-11-15T14:00:00.000Z",
    delayArrival: 45,
  };

  const result = selectCrossingArrival(crossing);
  assert.ok(result);
  assert.strictEqual(result.source, "delay_calculated");
  assert.strictEqual(
    result.arrivalTime.toISOString(),
    "2026-11-15T14:45:00.000Z"
  );

  const closure = calculateClosureWindow(result.arrivalTime);
  assert.ok(closure);
  assert.strictEqual(
    closure.start.toISOString(),
    "2026-11-15T14:35:00.000Z",
    "Should close 10 min before updated 14:45 arrival"
  );
  assert.strictEqual(
    closure.end.toISOString(),
    "2026-11-15T14:47:00.000Z",
    "Should clear 2 min after updated 14:45 arrival"
  );
});

test("Scenario 3: Early train (delayArrival = -10 min)", () => {
  const crossing = {
    stationCode: "LLU",
    scheduledArrival: "2026-11-15T14:00:00.000Z",
    delayArrival: -10,
  };

  const result = selectCrossingArrival(crossing);
  assert.ok(result);
  assert.strictEqual(result.source, "delay_calculated");
  assert.strictEqual(
    result.arrivalTime.toISOString(),
    "2026-11-15T13:50:00.000Z"
  );

  const closure = calculateClosureWindow(result.arrivalTime);
  assert.ok(closure);
  assert.strictEqual(
    closure.start.toISOString(),
    "2026-11-15T13:40:00.000Z"
  );
  assert.strictEqual(
    closure.end.toISOString(),
    "2026-11-15T13:52:00.000Z"
  );
});

test("Scenario 4: Actual arrival available (prefers actual over delay/schedule)", () => {
  const crossing = {
    stationCode: "LLU",
    scheduledArrival: "2026-11-15T14:00:00.000Z",
    delayArrival: 30, // calculated would be 14:30
    actualArrival: "2026-11-15T14:22:00.000Z", // actual recorded was 14:22
  };

  const result = selectCrossingArrival(crossing);
  assert.ok(result);
  assert.strictEqual(result.source, "actual");
  assert.strictEqual(
    result.arrivalTime.toISOString(),
    "2026-11-15T14:22:00.000Z"
  );

  const closure = calculateClosureWindow(crossing);
  assert.ok(closure);
  assert.strictEqual(
    closure.start.toISOString(),
    "2026-11-15T14:12:00.000Z"
  );
  assert.strictEqual(
    closure.end.toISOString(),
    "2026-11-15T14:24:00.000Z"
  );
});

test("Scenario 5: Live expected arrival available (prefers live expected over delay/schedule)", () => {
  const crossing = {
    stationCode: "LLU",
    scheduledArrival: "2026-11-15T14:00:00.000Z",
    delayArrival: 60, // calculated would be 15:00
  };

  const context = {
    stationLive: {
      expectedArrivalTime: "2026-11-15T14:40:00.000Z",
    },
  };

  const result = selectCrossingArrival(crossing, context);
  assert.ok(result);
  assert.strictEqual(result.source, "expected");
  assert.strictEqual(
    result.arrivalTime.toISOString(),
    "2026-11-15T14:40:00.000Z"
  );
});

test("Scenario 6: Missing live data (fallback to scheduled arrival)", () => {
  const crossing = {
    stationCode: "LLU",
    scheduledArrival: "2026-11-15T14:00:00.000Z",
    // No actualArrival, expectedArrival, or delayArrival
  };

  const result = selectCrossingArrival(crossing);
  assert.ok(result);
  assert.strictEqual(result.source, "scheduled");
  assert.strictEqual(
    result.arrivalTime.toISOString(),
    "2026-11-15T14:00:00.000Z"
  );
});

test("Scenario 7: Cancelled train (top-level, stop-level, and exception list)", () => {
  const baseTrain = {
    status: "running",
    currentLocation: { sequence: 5 },
    route: [
      {
        stationCode: "LLU",
        sequence: 15,
        status: "upcoming",
        scheduledArrival: "2026-11-15T14:00:00.000Z",
      },
    ],
  };

  // Case 7a: trainData.status === "cancelled"
  const train1 = { ...baseTrain, status: "cancelled" };
  const res1 = analyzeTrainForCrossing(train1, "LLU");
  assert.strictEqual(res1.affectsCrossing, false);
  assert.strictEqual(res1.reason, "cancelled");

  // Case 7b: crossing station cancelled
  const train2 = {
    ...baseTrain,
    route: [{ ...baseTrain.route[0], status: "cancelled" }],
  };
  const res2 = analyzeTrainForCrossing(train2, "LLU");
  assert.strictEqual(res2.affectsCrossing, false);
  assert.strictEqual(res2.reason, "cancelled");

  // Case 7c: exception contains cancellation for LLU
  const train3 = {
    ...baseTrain,
    exceptions: [
      {
        type: "partiallyCancelled",
        cancelledStations: ["LLU", "DHPR"],
      },
    ],
  };
  const res3 = analyzeTrainForCrossing(train3, "LLU");
  assert.strictEqual(res3.affectsCrossing, false);
  assert.strictEqual(res3.reason, "cancelled");
});

test("Scenario 8: Diverted train (top-level, stop-level, and skippedStations exception)", () => {
  const baseTrain = {
    status: "running",
    currentLocation: { sequence: 5 },
    route: [
      {
        stationCode: "LLU",
        sequence: 15,
        status: "upcoming",
        scheduledArrival: "2026-11-15T14:00:00.000Z",
      },
    ],
  };

  // Case 8a: trainData.status === "diverted"
  const train1 = { ...baseTrain, status: "diverted" };
  const res1 = analyzeTrainForCrossing(train1, "LLU");
  assert.strictEqual(res1.affectsCrossing, false);
  assert.strictEqual(res1.reason, "diverted");

  // Case 8b: crossing status diverted / skipped
  const train2 = {
    ...baseTrain,
    route: [{ ...baseTrain.route[0], status: "skipped" }],
  };
  const res2 = analyzeTrainForCrossing(train2, "LLU");
  assert.strictEqual(res2.affectsCrossing, false);
  assert.strictEqual(res2.reason, "diverted");

  // Case 8c: exception contains diversion with skippedStations including LLU
  const train3 = {
    ...baseTrain,
    exceptions: [
      {
        type: "DIVERTED",
        skippedStations: ["LLU"],
      },
    ],
  };
  const res3 = analyzeTrainForCrossing(train3, "LLU");
  assert.strictEqual(res3.affectsCrossing, false);
  assert.strictEqual(res3.reason, "diverted");
});

test("Scenario 9: Invalid timestamp handling", () => {
  const invalidCrossing = {
    stationCode: "LLU",
    scheduledArrival: "not-a-valid-date",
    delayArrival: "not-a-number",
  };

  const result = selectCrossingArrival(invalidCrossing);
  assert.strictEqual(result, null);

  const closure = calculateClosureWindow(invalidCrossing);
  assert.strictEqual(closure, null);

  assert.strictEqual(calculateClosureWindow(null), null);
  assert.strictEqual(calculateClosureWindow(""), null);
  assert.strictEqual(calculateClosureWindow(new Date("invalid")), null);
});

test("Scenario 10: Approaching train full integration", () => {
  const trainData = {
    status: "running",
    currentLocation: { sequence: 5 },
    route: [
      {
        stationCode: "UMB",
        sequence: 5,
        status: "departed",
      },
      {
        stationCode: "LLU",
        sequence: 12,
        status: "upcoming",
        scheduledArrival: "2026-11-15T14:00:00.000Z",
        delayArrival: 15,
      },
    ],
  };

  const res = analyzeTrainForCrossing(trainData, "LLU");
  assert.strictEqual(res.affectsCrossing, true);
  assert.strictEqual(res.reason, "upcoming_train");
  assert.strictEqual(res.relation, "upcoming");
  assert.ok(res.arrivalInfo);
  assert.strictEqual(
    res.arrivalInfo.arrivalTime.toISOString(),
    "2026-11-15T14:15:00.000Z"
  );

  const closure = calculateClosureWindow(res.arrivalInfo.arrivalTime);
  assert.ok(closure);
  assert.strictEqual(
    closure.start.toISOString(),
    "2026-11-15T14:05:00.000Z"
  );
  assert.strictEqual(
    closure.end.toISOString(),
    "2026-11-15T14:17:00.000Z"
  );
});

test("Scenario 11: Clearance buffer preservation (arrived 1 min ago, closure still active)", () => {
  const arrival = new Date("2026-11-15T14:10:00.000Z");
  const now = new Date("2026-11-15T14:11:00.000Z"); // 1 min after arrival

  const closure = calculateClosureWindow(arrival);
  assert.ok(closure);
  assert.strictEqual(closure.start.toISOString(), "2026-11-15T14:00:00.000Z");
  assert.strictEqual(closure.end.toISOString(), "2026-11-15T14:12:00.000Z");

  // Old logic (arrival < now) would have dropped it.
  assert.strictEqual(arrival < now, true, "Arrival is in the past");
  // New logic (closure.end < now) keeps it during clearance window
  assert.strictEqual(closure.end < now, false, "Closure window has NOT elapsed yet");
  assert.strictEqual(now <= closure.end, true, "Gate remains closed during clearance buffer");
});

test("Scenario 12: Indian Standard Time (IST / UTC+05:30) string parsing", () => {
  // Base date in UTC: 2026-11-15 10:00:00 UTC = 15:30:00 IST
  const baseDate = new Date("2026-11-15T10:00:00.000Z");

  const parsed = parseTimestamp("16:30", baseDate);
  assert.ok(parsed);

  // 16:30 IST is 11:00 UTC
  assert.strictEqual(
    parsed.toISOString(),
    "2026-11-15T11:00:00.000Z"
  );
});

test("Scenario 13: Midnight rollover for late night to early morning train", () => {
  // Base date: 23:45 IST on Nov 15 = 18:15 UTC on Nov 15
  const baseDate = new Date("2026-11-15T18:15:00.000Z");

  // Train scheduled at 00:30 IST tomorrow (Nov 16)
  const parsed = parseTimestamp("00:30", baseDate);
  assert.ok(parsed);

  // 00:30 IST on Nov 16 is 19:00 UTC on Nov 15
  assert.strictEqual(
    parsed.toISOString(),
    "2026-11-15T19:00:00.000Z"
  );
  // It is in the future relative to baseDate
  assert.ok(parsed.getTime() > baseDate.getTime(), "Rollover placed train 45 mins in future");
});

test("Scenario 14: Overlapping closure window merging", () => {
  const window1 = {
    start: new Date("2026-11-15T14:00:00.000Z"),
    end: new Date("2026-11-15T14:12:00.000Z"),
  };
  const window2 = {
    start: new Date("2026-11-15T14:08:00.000Z"),
    end: new Date("2026-11-15T14:20:00.000Z"),
  };

  const merged = mergeClosureWindows([window1, window2]);
  assert.strictEqual(merged.length, 1, "Should merge overlapping windows into one block");
  assert.strictEqual(
    merged[0].start.toISOString(),
    "2026-11-15T14:00:00.000Z"
  );
  assert.strictEqual(
    merged[0].end.toISOString(),
    "2026-11-15T14:20:00.000Z",
    "Should extend end to the latest overlapping closure end"
  );
});

