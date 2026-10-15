const express = require("express");

const {
  getCrossingStatus,
  getAllCrossings,
  createCrossing,
} = require("../controllers/crossing.controller");

const router = express.Router();

// Crossing registry.
router.get("/list", getAllCrossings);
router.post("/", createCrossing);

// Prediction for a specific crossing.
router.get("/:crossingId/status", getCrossingStatus);

module.exports = router;