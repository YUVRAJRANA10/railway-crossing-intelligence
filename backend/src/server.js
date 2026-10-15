require("dotenv").config({
  path: "../.env",
});

const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Connect to MongoDB before starting Express.
    await connectDB();

    // Start the API server only after the database connects.
    app.listen(PORT, () => {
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