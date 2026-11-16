const mongoose = require("mongoose");
const GateReport = require("../models/GateReport");

async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    // Older deployments created a unique { crossingId, reporterId } index.
    // That index prevents a user from reporting again in a later prediction
    // cycle. The current schema's cycle-scoped compound index replaces it.
    try {
      const indexes = await GateReport.collection.indexes();
      if (indexes.some((index) => index.name === "crossingId_1_reporterId_1")) {
        await GateReport.collection.dropIndex("crossingId_1_reporterId_1");
        console.log("Removed obsolete gate-report uniqueness index");
      }
    } catch (indexError) {
      // A fresh database has no GateReport collection yet.
      if (indexError.code !== 26 && indexError.codeName !== "NamespaceNotFound") {
        throw indexError;
      }
    }

    console.log("MongoDB connected successfully");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
}

module.exports = connectDB;
