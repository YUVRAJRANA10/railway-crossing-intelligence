const path = require("path");

// Load .env from the repo root regardless of where Node is invoked from.
require("dotenv").config({
  path: path.resolve(__dirname, "../../.env"),
});

// ---------------------------------------------------------------------------
// Validate required environment variables at startup.
// Values are never printed; only the missing key name is reported.
// ---------------------------------------------------------------------------
const REQUIRED_ENV = [
  "MONGODB_URI",
  "RAILRADAR_API_KEY",
];

const missing = REQUIRED_ENV.filter((key) => !process.env[key]);

if (missing.length > 0) {
  console.error(
    `[startup] Missing required environment variable(s): ${missing.join(", ")}`
  );
  console.error(
    "[startup] Add them to your .env file (local) or to your deployment secrets (production)."
  );
  process.exit(1);
}

const app = require("./app");
const connectDB = require("./config/db");
const { createServer } = require("http");
const { initializeChatSocket } = require("./services/chatSocket.service");

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Connect to MongoDB before starting Express.
    await connectDB();

    // Start the API server only after the database connects.
    const httpServer = createServer(app);
    initializeChatSocket(httpServer);
    httpServer.listen(PORT, () => {
      console.log(
        `Railway Crossing API running on port ${PORT}`
      );
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
}

startServer();
