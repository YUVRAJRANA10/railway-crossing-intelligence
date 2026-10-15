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

    gateNumber: {
      type: String,
      required: true,
      trim: true,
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
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Crossing", crossingSchema);