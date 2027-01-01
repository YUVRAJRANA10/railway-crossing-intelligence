const mongoose = require("mongoose");

const Crossing = require("../models/Crossing");
const GateReport = require("../models/GateReport");
const { getActiveCycle } = require("../services/predictionCycle.service");
const {
  getLiveStationBoardWithMeta,
  getRailRadarQuotaSummary,
} = require("../services/railRadar.service");
const { broadcastReportUpdate } = require("../services/chatSocket.service");

const VALID_TYPES = ["down", "open"];
const CONFLICT_THRESHOLD = 5;
const CROWD_REFRESH_THRESHOLD = 3;
const CROWD_REFRESH_COOLDOWN_MS = 10 * 60 * 1000;

// In-memory throttle so crowd disagreement can trigger at most 1 early refresh per 10 min per crossing.
const lastCrowdRefreshAt = new Map();

async function maybeTriggerCrowdRefresh(crossing, predictedState, reports) {
  const stationCode = crossing?.dataSource?.stationCode;
  if (!stationCode) return false;

  const opposingCount =
    predictedState === "OPEN" ? reports.down || 0 : reports.open || 0;
  if (opposingCount < CROWD_REFRESH_THRESHOLD) return false;

  const key = String(crossing._id);
  const nowMs = Date.now();
  const lastMs = lastCrowdRefreshAt.get(key) || 0;
  if (nowMs - lastMs < CROWD_REFRESH_COOLDOWN_MS) return false;

  try {
    const quota = await getRailRadarQuotaSummary();
    if (quota.budgetMode) return false;

    lastCrowdRefreshAt.set(key, nowMs);
    console.log(
      `[crowd-refresh] ${opposingCount} opposing reports on ${crossing.slug || key}; refreshing ${stationCode}`
    );
    getLiveStationBoardWithMeta(stationCode, { forceRefresh: true }).catch(
      (err) => console.warn("[crowd-refresh] Refresh failed:", err.message)
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Evaluate if crowd reports contradict the railway prediction state.
 * Triggers when >= 5 opposing reports exist in the active prediction cycle.
 */
function checkDiscrepancy(predictedState, reports = { down: 0, open: 0 }) {
  const isOpposingDown =
    predictedState === "OPEN" && (reports.down || 0) >= CONFLICT_THRESHOLD;
  const isOpposingOpen =
    predictedState === "CLOSED" && (reports.open || 0) >= CONFLICT_THRESHOLD;

  if (isOpposingDown) {
    return {
      hasDiscrepancy: true,
      discrepancyType: "COMMUNITY_REPORTS_CLOSED",
      threshold: CONFLICT_THRESHOLD,
      message:
        "Community reports gate is DOWN, but live railway data predicts OPEN.",
    };
  }

  if (isOpposingOpen) {
    return {
      hasDiscrepancy: true,
      discrepancyType: "COMMUNITY_REPORTS_OPEN",
      threshold: CONFLICT_THRESHOLD,
      message:
        "Community reports gate is OPEN, but live railway data predicts CLOSED.",
    };
  }

  return {
    hasDiscrepancy: false,
    discrepancyType: null,
    threshold: CONFLICT_THRESHOLD,
    message: null,
  };
}

/**
 * Helper to compute active-cycle report counts for a crossing.
 */
async function getCycleReportCounts(crossingId, predictionCycleId) {
  const counts = await GateReport.aggregate([
    {
      $match: {
        crossingId: new mongoose.Types.ObjectId(crossingId),
        predictionCycleId: String(predictionCycleId),
      },
    },
    {
      $group: {
        _id: "$type",
        count: { $sum: 1 },
      },
    },
  ]);

  const reports = {
    down: 0,
    open: 0,
  };

  for (const item of counts) {
    if (reports[item._id] !== undefined) {
      reports[item._id] = item.count;
    }
  }

  return reports;
}

// Submit or change an authenticated user's report for the active prediction cycle.
async function submitReport(req, res, next) {
  try {
    const { crossingId } = req.params;
    const { type } = req.body;

    // Identity comes strictly from the verified Firebase token.
    const reporterId = req.user.uid;

    if (!mongoose.isValidObjectId(crossingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid crossing ID",
      });
    }

    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Type must be 'down' or 'open'",
      });
    }

    const crossing = await Crossing.findOne({
      _id: crossingId,
      isActive: true,
    });

    if (!crossing) {
      return res.status(404).json({
        success: false,
        message: "Crossing not found",
      });
    }

    // Resolve active prediction cycle
    const activeCycle = await getActiveCycle(crossingId);

    // Atomically upsert the single active report for this user in this cycle
    const report = await GateReport.findOneAndUpdate(
      {
        crossingId,
        predictionCycleId: activeCycle.cycleId,
        reporterId,
      },
      {
        $set: { type },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    const reports = await getCycleReportCounts(crossingId, activeCycle.cycleId);
    const discrepancy = checkDiscrepancy(activeCycle.state, reports);

    // Fire-and-forget early station-board refresh when crowd reports strongly disagree (rate-limited).
    maybeTriggerCrowdRefresh(crossing, activeCycle.state, reports);

    // Broadcast updated aggregate counts (never expose any user's personal identity or myReport).
    broadcastReportUpdate(crossingId, {
      crossingId,
      predictionCycleId: activeCycle.cycleId,
      predictedState: activeCycle.state,
      reports,
      downCount: reports.down,
      openCount: reports.open,
      hasDiscrepancy: discrepancy.hasDiscrepancy,
      discrepancyType: discrepancy.discrepancyType,
      discrepancyMessage: discrepancy.message,
    });

    return res.json({
      success: true,
      crossingId,
      predictionCycleId: activeCycle.cycleId,
      predictedState: activeCycle.state,
      reports,
      downCount: reports.down,
      openCount: reports.open,
      myReport: report.type,
      hasDiscrepancy: discrepancy.hasDiscrepancy,
      discrepancyType: discrepancy.discrepancyType,
      discrepancyMessage: discrepancy.message,
    });
  } catch (error) {
    next(error);
  }
}

// Get public report counts and the authenticated user's report for the active prediction cycle.
async function getReports(req, res, next) {
  try {
    const { crossingId } = req.params;

    if (!mongoose.isValidObjectId(crossingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid crossing ID",
      });
    }

    const crossingExists = await Crossing.exists({
      _id: crossingId,
      isActive: true,
    });

    if (!crossingExists) {
      return res.status(404).json({
        success: false,
        message: "Crossing not found",
      });
    }

    // Resolve the active prediction cycle for this crossing
    const activeCycle = await getActiveCycle(crossingId);

    const [reports, myReport] = await Promise.all([
      getCycleReportCounts(crossingId, activeCycle.cycleId),

      // GET remains public. Look up user's report if authenticated.
      req.user?.uid
        ? GateReport.findOne({
            crossingId,
            predictionCycleId: activeCycle.cycleId,
            reporterId: req.user.uid,
          })
            .select("type -_id")
            .lean()
        : Promise.resolve(null),
    ]);

    const discrepancy = checkDiscrepancy(activeCycle.state, reports);

    return res.json({
      success: true,
      crossingId,
      predictionCycleId: activeCycle.cycleId,
      predictedState: activeCycle.state,
      reports,
      downCount: reports.down,
      openCount: reports.open,
      myReport: myReport?.type ?? null,
      hasDiscrepancy: discrepancy.hasDiscrepancy,
      discrepancyType: discrepancy.discrepancyType,
      discrepancyMessage: discrepancy.message,
    });
  } catch (error) {
    next(error);
  }
}

// Remove only the authenticated user's report in the active prediction cycle.
async function deleteReport(req, res, next) {
  try {
    const { crossingId } = req.params;

    if (!mongoose.isValidObjectId(crossingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid crossing ID",
      });
    }

    const crossingExists = await Crossing.exists({
      _id: crossingId,
      isActive: true,
    });

    if (!crossingExists) {
      return res.status(404).json({
        success: false,
        message: "Crossing not found",
      });
    }

    const activeCycle = await getActiveCycle(crossingId);

    await GateReport.deleteOne({
      crossingId,
      predictionCycleId: activeCycle.cycleId,
      reporterId: req.user.uid,
    });

    const reports = await getCycleReportCounts(crossingId, activeCycle.cycleId);
    const discrepancy = checkDiscrepancy(activeCycle.state, reports);

    broadcastReportUpdate(crossingId, {
      crossingId,
      predictionCycleId: activeCycle.cycleId,
      predictedState: activeCycle.state,
      reports,
      downCount: reports.down,
      openCount: reports.open,
      hasDiscrepancy: discrepancy.hasDiscrepancy,
      discrepancyType: discrepancy.discrepancyType,
      discrepancyMessage: discrepancy.message,
    });

    return res.json({
      success: true,
      crossingId,
      predictionCycleId: activeCycle.cycleId,
      predictedState: activeCycle.state,
      reports,
      downCount: reports.down,
      openCount: reports.open,
      myReport: null,
      hasDiscrepancy: discrepancy.hasDiscrepancy,
      discrepancyType: discrepancy.discrepancyType,
      discrepancyMessage: discrepancy.message,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  submitReport,
  getReports,
  deleteReport,
  getCycleReportCounts,
  checkDiscrepancy,
};
