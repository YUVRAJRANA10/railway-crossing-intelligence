const express = require("express");

const {
  getCrossingStatus,
  getAllCrossings,
  createCrossing,
} = require("../controllers/crossing.controller");

const { requireAuth } = require("../middleware/auth.middleware");

const router = express.Router();

// Public: list active crossings.
router.get("/list", getAllCrossings);

// Admin-only: create a new crossing record.
// Protected by requireAuth + server-side admin UID allowlist (see controller).
router.post("/", requireAuth, createCrossing);

// Public: live prediction for a specific crossing.
router.get("/:crossingId/status", getCrossingStatus);

module.exports = router;