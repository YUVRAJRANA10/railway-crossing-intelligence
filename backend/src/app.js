const express = require("express");
const cors = require("cors");
const crossingRoutes = require("./routes/crossing.routes");
const reportRoutes = require("./routes/report.routes");
const messageRoutes = require("./routes/message.routes");
const healthRoutes = require("./routes/health.routes");
const errorHandler = require("./middleware/error.middleware");

const app = express();

// ---------------------------------------------------------------------------
// CORS
// In production set FRONTEND_URL to your deployed frontend origin.
// Falls back to the Vite dev server for local development.
// ---------------------------------------------------------------------------
const ALLOWED_ORIGIN =
  process.env.FRONTEND_URL || "http://localhost:5173";

app.use(
  cors({
    origin: ALLOWED_ORIGIN,
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
  })
);

// Limit request body to 10 KB to reduce abuse surface.
app.use(express.json({ limit: "10kb" }));

app.use("/health", healthRoutes);
app.use("/api/crossing", crossingRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/messages", messageRoutes);
app.use(errorHandler);

module.exports = app;
