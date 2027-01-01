const express = require("express");

const {
  getCrossingStatus,
  getCrossingInsights,
  getAllCrossings,
  getNearbyCrossings,
  getCrossingLocations,
  getCrossingBySlug,
  createCrossing,
} = require("../controllers/crossing.controller");

const { requireAuth } = require("../middleware/auth.middleware");

const router = express.Router();

// Public: list active crossings (supports optional ?state=&district=&city=&q= filters).
router.get("/list", getAllCrossings);

// Public: State -> District -> City hierarchy with crossing counts.
router.get("/locations", getCrossingLocations);

// Public: nearest active crossings by latitude/longitude.
router.get("/nearby", getNearbyCrossings);

// Public: resolve a crossing by shareable slug (e.g. /c/lalru-gate-110-spl).
router.get("/slug/:slug", getCrossingBySlug);

// Admin-only: create a new crossing record.
// Protected by requireAuth + server-side admin UID allowlist (see controller).
router.post("/", requireAuth, createCrossing);

// Public: live prediction for a specific crossing.
router.get("/:crossingId/status", getCrossingStatus);

// Public: strong-history peak-hour insights (hidden on UI until ready: true).
router.get("/:crossingId/insights", getCrossingInsights);

module.exports = router;
