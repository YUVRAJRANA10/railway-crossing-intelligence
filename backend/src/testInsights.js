const test = require("node:test");
const assert = require("node:assert/strict");

const {
  computePeakHourInsights,
} = require("./services/insights.service");

function makeCycle(isoStart, durationMin = 12) {
  const start = new Date(isoStart);
  const end = new Date(start.getTime() + durationMin * 60 * 1000);
  return {
    state: "CLOSED",
    closureStart: start,
    closureEnd: end,
  };
}

test("computePeakHourInsights stays hidden below 7 days or 20 cycles", () => {
  // 20 cycles but only 3 distinct days → NOT ready
  const fewDays = [];
  for (let i = 0; i < 20; i += 1) {
    const day = (i % 3) + 1;
    fewDays.push(makeCycle(`2027-01-0${day}T09:00:00.000Z`, 12));
  }
  const r1 = computePeakHourInsights(fewDays);
  assert.equal(r1.ready, false);
  assert.deepEqual(r1.peakWindows, []);

  // 7 distinct days but only 14 cycles → NOT ready
  const fewCycles = [];
  for (let day = 1; day <= 7; day += 1) {
    fewCycles.push(makeCycle(`2027-01-0${day}T09:00:00.000Z`, 12));
    fewCycles.push(makeCycle(`2027-01-0${day}T11:30:00.000Z`, 15));
  }
  const r2 = computePeakHourInsights(fewCycles);
  assert.equal(r2.ready, false);
  assert.deepEqual(r2.peakWindows, []);
});

test("computePeakHourInsights computes IST 2-hour peak windows when history is strong", () => {
  const cycles = [];
  for (let day = 1; day <= 8; day += 1) {
    // 09:00 UTC = 14:30 IST → 2 PM–4 PM bucket (index 7)
    cycles.push(makeCycle(`2027-01-0${day}T09:00:00.000Z`, 12));
    cycles.push(makeCycle(`2027-01-0${day}T09:15:00.000Z`, 18));
    // 03:30 UTC = 09:00 IST → 8 AM–10 AM bucket (index 4)
    cycles.push(makeCycle(`2027-01-0${day}T03:30:00.000Z`, 12));
  }

  const result = computePeakHourInsights(cycles);
  assert.equal(result.ready, true);
  assert.equal(result.totalDays, 8);
  assert.equal(result.totalCycles, 24);
  assert.equal(result.avgDurationMinutes, 14);
  assert.equal(result.buckets.length, 12);
  assert.equal(result.peakWindows[0].label, "2 PM–4 PM");
  assert.equal(result.peakWindows[0].count, 16);
  assert.equal(result.peakWindows[1].label, "8 AM–10 AM");
  assert.equal(result.peakWindows[1].count, 8);
});
