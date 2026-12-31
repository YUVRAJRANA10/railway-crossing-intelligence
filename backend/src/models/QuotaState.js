const mongoose = require("mongoose");

// Persistent per-key quota ledger and cooldown tracking.
// Stores only a slot label (e.g. "railradar:0") — never raw API keys.
const quotaStateSchema = new mongoose.Schema(
  {
    keySlot: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    periodKey: {
      type: String,
      required: true,
    },

    callsUsed: {
      type: Number,
      default: 0,
      min: 0,
    },

    monthlyLimit: {
      type: Number,
      default: 500,
      min: 1,
    },

    cooldownUntil: {
      type: Date,
      default: null,
    },

    lastStatus: {
      type: Number,
      default: null,
    },

    lastErrorAt: {
      type: Date,
      default: null,
    },

    lastUsedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("QuotaState", quotaStateSchema);
