const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();

// GET /health
// Returns application status and database connectivity.
// Safe to expose publicly: no credentials or internal paths are included.
router.get("/", (req, res) => {
  const dbState = mongoose.connection.readyState;

  // Mongoose readyState: 0=disconnected 1=connected 2=connecting 3=disconnecting
  const dbStatus =
    dbState === 1
      ? "connected"
      : dbState === 2
      ? "connecting"
      : "disconnected";

  const status = dbState === 1 ? "ok" : "degraded";

  res.status(dbState === 1 ? 200 : 503).json({
    status,
    uptime: Math.floor(process.uptime()),
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;

