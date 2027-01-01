const MIN_DISTINCT_DAYS = 7;
const MIN_CLOSED_CYCLES = 20;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toIstDate(value) {
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return null;
  return new Date(d.getTime() + IST_OFFSET_MS);
}

function formatHour12(hour24) {
  const h = ((hour24 % 24) + 24) % 24;
  if (h === 0) return "12 AM";
  if (h === 12) return "12 PM";
  return h > 12 ? `${h - 12} PM` : `${h} AM`;
}

/**
 * Compute IST 2-hour peak closure patterns strictly from recorded CLOSED cycles.
 * Returns `{ ready: false }` unless the crossing meets BOTH minimum history gates
 * (>= 7 distinct IST days AND >= 20 valid CLOSED cycles).
 */
function computePeakHourInsights(closedCycles = [], options = {}) {
  const minDays = options.minDays ?? MIN_DISTINCT_DAYS;
  const minCycles = options.minCycles ?? MIN_CLOSED_CYCLES;

  const validCycles = [];
  const distinctDays = new Set();

  for (const cycle of closedCycles) {
    if (!cycle) continue;
    const rawStart = cycle.closureStart || cycle.createdAt;
    const istStart = toIstDate(rawStart);
    if (!istStart) continue;

    const dayKey = `${istStart.getUTCFullYear()}-${String(
      istStart.getUTCMonth() + 1
    ).padStart(2, "0")}-${String(istStart.getUTCDate()).padStart(2, "0")}`;

    let durationMinutes = null;
    if (cycle.closureStart && cycle.closureEnd) {
      const startMs = new Date(cycle.closureStart).getTime();
      const endMs = new Date(cycle.closureEnd).getTime();
      const diffMin = (endMs - startMs) / 60000;
      if (!isNaN(diffMin) && diffMin >= 1 && diffMin <= 120) {
        durationMinutes = diffMin;
      }
    }

    distinctDays.add(dayKey);
    validCycles.push({
      bucketIndex: Math.floor(istStart.getUTCHours() / 2), // 0..11 (2-hour blocks)
      durationMinutes,
    });
  }

  const totalCycles = validCycles.length;
  const totalDays = distinctDays.size;

  // Enforce strict strong-history gates: never surface noisy early patterns.
  if (totalDays < minDays || totalCycles < minCycles) {
    return {
      ready: false,
      totalDays,
      totalCycles,
      avgDurationMinutes: null,
      peakWindows: [],
      buckets: [],
    };
  }

  const counts = new Array(12).fill(0);
  let durationSum = 0;
  let durationCount = 0;

  for (const item of validCycles) {
    counts[item.bucketIndex] += 1;
    if (item.durationMinutes != null) {
      durationSum += item.durationMinutes;
      durationCount += 1;
    }
  }

  const maxCount = Math.max(...counts, 1);

  const buckets = counts.map((count, idx) => {
    const startHour = idx * 2;
    const endHour = (idx + 1) * 2;
    return {
      index: idx,
      startHour,
      endHour,
      label: `${formatHour12(startHour)}–${formatHour12(endHour)}`,
      count,
      intensity: Number((count / maxCount).toFixed(2)),
    };
  });

  const peakWindows = [...buckets]
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  const avgDurationMinutes =
    durationCount > 0 ? Math.round(durationSum / durationCount) : null;

  return {
    ready: true,
    totalDays,
    totalCycles,
    avgDurationMinutes,
    peakWindows,
    buckets,
  };
}

module.exports = {
  MIN_DISTINCT_DAYS,
  MIN_CLOSED_CYCLES,
  computePeakHourInsights,
};
