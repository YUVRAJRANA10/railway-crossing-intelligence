const mongoose = require("mongoose");

const predictionCycleSchema = new mongoose.Schema(
  {
    crossingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Crossing",
      required: true,
      index: true,
    },

    cycleId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    state: {
      type: String,
      enum: ["OPEN", "CLOSED"],
      required: true,
    },

    trainNumber: {
      type: String,
      default: null,
    },

    closureStart: {
      type: Date,
      default: null,
    },

    closureEnd: {
      type: Date,
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

predictionCycleSchema.index({ crossingId: 1, isActive: 1 });

module.exports = mongoose.model("PredictionCycle", predictionCycleSchema);

