const mongoose = require("mongoose");

// Persistent L2 cache snapshot for RailRadar responses.
// Survives restarts/deploys and retains stale copies briefly for SWR fallback.
const apiCacheSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    value: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },

    fetchedAt: {
      type: Date,
      required: true,
    },

    freshUntil: {
      type: Date,
      required: true,
      index: true,
    },

    staleUntil: {
      type: Date,
      required: true,
    },

    ttlMs: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: false,
  }
);

// Automatically prune expired stale snapshots via MongoDB TTL monitor.
apiCacheSchema.index({ staleUntil: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("ApiCache", apiCacheSchema);
