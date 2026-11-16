function isStationInList(stationCode, list) {
  if (!list || !Array.isArray(list) || !stationCode) return false;
  const target = stationCode.trim().toUpperCase();
  return list.some((item) => {
    if (typeof item === "string") {
      return item.trim().toUpperCase() === target;
    }
    const code = item?.stationCode || item?.code;
    return Boolean(code && String(code).trim().toUpperCase() === target);
  });
}

function isTrainCancelled(trainData, crossing, stationCode) {
  if (!trainData) return false;

  if (trainData.status === "cancelled" || trainData.isCancelled === true) {
    return true;
  }

  if (crossing && (crossing.status === "cancelled" || crossing.isCancelled === true)) {
    return true;
  }

  if (trainData.exceptions) {
    const list = Array.isArray(trainData.exceptions)
      ? trainData.exceptions
      : [trainData.exceptions];

    for (const ex of list) {
      if (!ex) continue;
      const type = String(ex.type || ex.exceptionType || "").toLowerCase();
      if (type === "cancelled" || type === "partiallycancelled" || type === "partially_cancelled") {
        if (!ex.cancelledStations && !ex.skippedStations) {
          return true;
        }
        if (
          isStationInList(stationCode, ex.cancelledStations) ||
          isStationInList(stationCode, ex.skippedStations)
        ) {
          return true;
        }
      }
    }
  }

  return false;
}

function isTrainDiverted(trainData, crossing, stationCode) {
  if (!trainData) return false;

  if (trainData.status === "diverted" || trainData.isDiverted === true) {
    return true;
  }

  if (
    crossing &&
    (crossing.status === "diverted" ||
      crossing.status === "skipped" ||
      crossing.isDiverted === true)
  ) {
    return true;
  }

  if (trainData.exceptions) {
    const list = Array.isArray(trainData.exceptions)
      ? trainData.exceptions
      : [trainData.exceptions];

    for (const ex of list) {
      if (!ex) continue;
      const type = String(ex.type || ex.exceptionType || "").toLowerCase();
      if (type === "diverted") {
        if (isStationInList(stationCode, ex.skippedStations)) {
          return true;
        }
        if (!ex.skippedStations && !ex.divertedStations) {
          return true;
        }
      }
    }
  }

  return false;
}

function parseTimestamp(value, baseDate = new Date()) {
  if (value == null || value === "") return null;

  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }

  if (typeof value !== "string" && typeof value !== "number") {
    return null;
  }

  // 1. Direct parse (ISO 8601, RFC2822, UNIX epoch millis)
  const direct = new Date(value);
  if (!isNaN(direct.getTime())) {
    return direct;
  }

  // 2. Parse time-only strings like "14:30" or "14:30:00" in Indian Standard Time (UTC+05:30)
  if (typeof value === "string") {
    const match = value.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (match) {
      const hours = parseInt(match[1], 10);
      const minutes = parseInt(match[2], 10);
      const seconds = parseInt(match[3] || "0", 10);

      if (
        hours >= 0 &&
        hours < 24 &&
        minutes >= 0 &&
        minutes < 60 &&
        seconds >= 0 &&
        seconds < 60
      ) {
        // Calculate date components anchored in IST (UTC+05:30)
        const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
        const istNow = new Date(baseDate.getTime() + IST_OFFSET_MS);

        const year = istNow.getUTCFullYear();
        const month = String(istNow.getUTCMonth() + 1).padStart(2, "0");
        const day = String(istNow.getUTCDate()).padStart(2, "0");

        const hh = String(hours).padStart(2, "0");
        const mm = String(minutes).padStart(2, "0");
        const ss = String(seconds).padStart(2, "0");

        // Construct explicit IST ISO-8601 timestamp (+05:30)
        let candidate = new Date(
          `${year}-${month}-${day}T${hh}:${mm}:${ss}+05:30`
        );

        if (!isNaN(candidate.getTime())) {
          // Midnight rollover detection:
          // If candidate is > 12 hours in the past relative to baseDate, it is for tomorrow
          if (candidate.getTime() - baseDate.getTime() < -12 * 60 * 60 * 1000) {
            candidate = new Date(candidate.getTime() + 24 * 60 * 60 * 1000);
          }
          // If candidate is > 14 hours in the future relative to baseDate, it belongs to yesterday
          else if (
            candidate.getTime() - baseDate.getTime() >
            14 * 60 * 60 * 1000
          ) {
            candidate = new Date(candidate.getTime() - 24 * 60 * 60 * 1000);
          }

          return candidate;
        }
      }
    }
  }

  return null;
}

/**
 * Robust arrival selection:
 * 1. Prefer valid actual arrival if the train has arrived.
 * 2. Otherwise use valid live/expected arrival.
 * 3. Otherwise calculate from scheduled arrival plus a valid arrival delay.
 * 4. Fall back to scheduled arrival only when no reliable live information is available.
 */
function selectCrossingArrival(crossing, context = {}) {
  if (!crossing || typeof crossing !== "object") {
    return null;
  }

  const { stationLive, stationItem, trainData } = context;

  // 1. Valid actual arrival
  if (crossing.actualArrival) {
    const parsedActual = parseTimestamp(crossing.actualArrival);
    if (parsedActual) {
      return {
        arrivalTime: parsedActual,
        source: "actual",
        raw: crossing.actualArrival,
      };
    }
  }

  // 2. Valid live/expected arrival
  const expectedCandidates = [
    crossing.expectedArrival,
    crossing.live?.expectedArrivalTime,
    stationLive?.expectedArrivalTime,
    stationItem?.live?.expectedArrivalTime,
  ];

  for (const candidate of expectedCandidates) {
    if (candidate) {
      const parsedExpected = parseTimestamp(candidate);
      if (parsedExpected) {
        return {
          arrivalTime: parsedExpected,
          source: "expected",
          raw: candidate,
        };
      }
    }
  }

  // 3. Scheduled arrival + valid arrival delay
  const scheduledCandidate =
    crossing.scheduledArrival ||
    stationItem?.stop?.scheduledArrival ||
    stationItem?.stop?.arrival;

  const parsedScheduled = parseTimestamp(scheduledCandidate);

  const delayCandidate =
    crossing.delayArrival ??
    stationLive?.delayMinutes ??
    stationItem?.live?.delayMinutes ??
    trainData?.currentLocation?.delayMinutes ??
    trainData?.delayMinutes;

  if (
    parsedScheduled &&
    delayCandidate != null &&
    delayCandidate !== "" &&
    !isNaN(Number(delayCandidate))
  ) {
    const delayMinutes = Number(delayCandidate);
    const calculated = new Date(
      parsedScheduled.getTime() + delayMinutes * 60 * 1000
    );

    if (!isNaN(calculated.getTime())) {
      return {
        arrivalTime: calculated,
        source: "delay_calculated",
        delayMinutes,
        baseScheduledArrival: parsedScheduled,
      };
    }
  }

  // 4. Fallback to scheduled arrival
  if (parsedScheduled) {
    return {
      arrivalTime: parsedScheduled,
      source: "scheduled",
      raw: scheduledCandidate,
    };
  }

  return null;
}

function getCrossingFromRoute(trainData, stationCode) {
  return trainData.route?.find(
    (station) => station.stationCode === stationCode
  );
}

function getCrossingRelation(trainData, crossing) {
  const currentSequence =
    trainData.currentLocation?.sequence;

  const crossingSequence =
    crossing?.sequence;

  if (
    currentSequence == null ||
    crossingSequence == null
  ) {
    return "unknown";
  }

  if (currentSequence < crossingSequence) {
    return "upcoming";
  }

  if (currentSequence === crossingSequence) {
    return "at_crossing";
  }

  return "passed";
}

function analyzeTrainForCrossing(trainData, stationCode = "LLU", context = {}) {
  const normalizedStationCode = (stationCode || "LLU").trim().toUpperCase();

  const crossing = getCrossingFromRoute(
    trainData,
    normalizedStationCode
  );

  if (isTrainCancelled(trainData, crossing, normalizedStationCode)) {
    return {
      affectsCrossing: false,
      reason: "cancelled",
    };
  }

  if (isTrainDiverted(trainData, crossing, normalizedStationCode)) {
    return {
      affectsCrossing: false,
      reason: "diverted",
    };
  }

  if (!crossing) {
    return {
      affectsCrossing: false,
      reason: "crossing_not_in_route",
    };
  }

  const relation = getCrossingRelation(
    trainData,
    crossing
  );

  if (relation !== "upcoming" && relation !== "at_crossing") {
    return {
      affectsCrossing: false,
      reason: relation,
      relation,
      crossing,
    };
  }

  if (crossing.status !== "upcoming" && relation !== "at_crossing") {
    return {
      affectsCrossing: false,
      reason: "crossing_not_upcoming",
      crossing,
    };
  }

  const arrivalInfo = selectCrossingArrival(crossing, {
    trainData,
    ...context,
  });

  return {
    affectsCrossing: true,
    reason: "upcoming_train",
    crossing,
    relation,
    arrivalInfo,
  };
}

module.exports = {
  analyzeTrainForCrossing,
  selectCrossingArrival,
  parseTimestamp,
  isTrainCancelled,
  isTrainDiverted,
};
