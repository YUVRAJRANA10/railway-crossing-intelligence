const mongoose = require("mongoose");

const crossingSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    // Optional: most commuters recognize crossings by road/area/map pin rather than gate number.
    gateNumber: {
      type: String,
      default: null,
      trim: true,
    },

    state: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },

    district: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },

    city: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },

    area: {
      type: String,
      default: null,
      trim: true,
    },

    roadName: {
      type: String,
      default: null,
      trim: true,
    },

    corridor: {
      type: String,
      default: null,
      trim: true,
    },

    trackCount: {
      type: Number,
      default: 1,
      min: 1,
    },

    location: {
      latitude: {
        type: Number,
        required: true,
      },

      longitude: {
        type: Number,
        required: true,
      },
    },

    // GeoJSON Point for MongoDB 2dsphere proximity queries ([longitude, latitude]).
    geo: {
      type: {
        type: String,
        enum: ["Point"],
      },
      coordinates: {
        type: [Number],
      },
    },

    dataSource: {
      provider: {
        type: String,
        enum: ["railradar", "manual", "other"],
        default: "railradar",
      },

      stationCode: {
        type: String,
        uppercase: true,
        trim: true,
      },

      stationName: {
        type: String,
        default: null,
        trim: true,
      },

      distanceToStationKm: {
        type: Number,
        default: null,
      },
    },

    // Optional per-crossing closure buffer calibration (minutes before/after station ETA).
    closureBufferBefore: {
      type: Number,
      default: 10,
      min: 1,
      max: 30,
    },

    closureBufferAfter: {
      type: Number,
      default: 2,
      min: 1,
      max: 20,
    },

    source: {
      type: String,
      enum: ["verified", "osm_imported", "community"],
      default: "verified",
    },

    // Stable OpenStreetMap node ID (prevents duplicate inserts on re-import).
    osmId: {
      type: Number,
      default: undefined,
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

crossingSchema.index({ geo: "2dsphere" });
crossingSchema.index({ state: 1, district: 1, city: 1 });
crossingSchema.index({ osmId: 1 }, { unique: true, sparse: true });

// Keep GeoJSON Point automatically synchronized with location.latitude/longitude.
crossingSchema.pre("save", function syncGeoPoint() {
  if (
    this.location &&
    typeof this.location.latitude === "number" &&
    typeof this.location.longitude === "number"
  ) {
    this.geo = {
      type: "Point",
      coordinates: [this.location.longitude, this.location.latitude],
    };
  }
});

module.exports = mongoose.model("Crossing", crossingSchema);
