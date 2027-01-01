const CLOSURE_BUFFER_BEFORE = 10;
const CLEARANCE_BUFFER_AFTER = 2;

function calculateClosureWindow(target, options = {}) {
  const bufferBefore = options.bufferBefore ?? CLOSURE_BUFFER_BEFORE;
  const bufferAfter = options.bufferAfter ?? CLEARANCE_BUFFER_AFTER;

  let arrivalTime = null;

  if (target instanceof Date) {
    arrivalTime = isNaN(target.getTime()) ? null : target;
  } else if (typeof target === "string" || typeof target === "number") {
    const parsed = new Date(target);
    arrivalTime = isNaN(parsed.getTime()) ? null : parsed;
  } else if (target && typeof target === "object") {
    const candidate =
      target.estimatedArrival ??
      target.expectedArrival ??
      target.actualArrival ??
      target.scheduledArrival;

    if (candidate instanceof Date) {
      arrivalTime = isNaN(candidate.getTime()) ? null : candidate;
    } else if (candidate) {
      const parsed = new Date(candidate);
      arrivalTime = isNaN(parsed.getTime()) ? null : parsed;
    }
  }

  if (!arrivalTime) {
    return null;
  }

  const closureStart = new Date(
    arrivalTime.getTime() - bufferBefore * 60 * 1000
  );

  const closureEnd = new Date(
    arrivalTime.getTime() + bufferAfter * 60 * 1000
  );

  return {
    start: closureStart,
    end: closureEnd,
  };
}

function mergeClosureWindows(windows) {
  if (!windows.length) {
    return [];
  }

  // Clone each window so merging overlapping blocks never mutates individual train closures.
  const sorted = windows
    .map((w) => ({
      start: new Date(w.start),
      end: new Date(w.end),
    }))
    .sort((a, b) => a.start.getTime() - b.start.getTime());

  const merged = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const current = merged[merged.length - 1];
    const next = sorted[i];

    if (next.start.getTime() <= current.end.getTime()) {
      if (next.end.getTime() > current.end.getTime()) {
        current.end = next.end;
      }
    } else {
      merged.push(next);
    }
  }

  return merged;
}

module.exports = {
  calculateClosureWindow,
  mergeClosureWindows,
};
