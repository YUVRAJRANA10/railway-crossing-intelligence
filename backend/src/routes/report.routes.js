const express = require("express");
const {
  optionalAuth,
} = require("../middleware/optionalAuth.middleware");
const {
  submitReport,
  getReports,
  deleteReport,
} = require("../controllers/report.controller");

const { requireAuth } = require("../middleware/auth.middleware");

const router = express.Router();

// Public: anyone can see gate-report counts.
router.get("/:crossingId", optionalAuth, getReports);

// Authenticated: users can submit or update their reports.
router.post("/:crossingId", requireAuth, submitReport);

// Authenticated: users can remove their reports.
router.delete("/:crossingId", requireAuth, deleteReport);

module.exports = router;