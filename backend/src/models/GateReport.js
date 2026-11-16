const mongoose = require("mongoose");

const gateReportSchema = new mongoose.Schema(
  {
    crossingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Crossing",
      required: true,
      index: true,
    },

    predictionCycleId: {
      type: String,
      required: true,
      index: true,
    },

    reporterId: {
      type: String,
      required: true,
    },

    type: {
      type: String,
      enum: ["down", "open"],
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Exactly one active report per reporter per prediction cycle per crossing.
gateReportSchema.index(
  { crossingId: 1, predictionCycleId: 1, reporterId: 1 },
  { unique: true }
);

module.exports = mongoose.model("GateReport", gateReportSchema);
