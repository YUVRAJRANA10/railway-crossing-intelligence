const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    crossingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Crossing",
      required: true,
      index: true,
    },

    reporterId: {
      type: String,
      required: true,
      maxlength: 100,
    },

    type: {
      type: String,
      enum: [
        "GATE OPEN",
        "GATE DOWN",
        "TRAFFIC",
        "TRAIN APPROACHING",
        "OTHER",
      ],
      required: true,
    },

    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
  },
  {
    timestamps: true,
  }
);

messageSchema.index({ crossingId: 1, createdAt: -1 });

module.exports = mongoose.model("Message", messageSchema);