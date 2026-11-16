const mongoose = require("mongoose");

const Crossing = require("../models/Crossing");
const Message = require("../models/Message");
const { broadcastChatMessage } = require("../services/chatSocket.service");

const VALID_TYPES = [
  "GATE OPEN",
  "GATE DOWN",
  "TRAFFIC",
  "TRAIN APPROACHING",
  "OTHER",
];

// Retrieve recent messages publicly.
async function getMessages(req, res, next) {
  try {
    const { crossingId } = req.params;

    if (!mongoose.isValidObjectId(crossingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid crossing ID",
      });
    }

    const crossing = await Crossing.findOne({
      _id: crossingId,
      isActive: true,
    }).select("_id");

    if (!crossing) {
      return res.status(404).json({
        success: false,
        message: "Crossing not found",
      });
    }

    const messages = await Message.find({ crossingId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    messages.reverse();

    return res.json({
      success: true,
      messages: messages.map((message) => ({
        id: message._id,
        type: message.type,
        text: message.text,
        createdAt: message.createdAt,
        author: "Anonymous commuter",

        // Existing anonymous messages remain historical records.
        // Personal ownership will be added using verified UIDs.
        isOwn: Boolean(
          req.user?.uid &&
          message.reporterId === req.user.uid
        ),
      })),
    });
  } catch (error) {
    next(error);
  }
}

// Save a new observation from an authenticated user.
async function createMessage(req, res, next) {
  try {
    const { crossingId } = req.params;
    const { type, text } = req.body;

    // Never trust a reporter ID supplied by the browser.
    const reporterId = req.user.uid;

    if (!mongoose.isValidObjectId(crossingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid crossing ID",
      });
    }

    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid observation type",
      });
    }

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.trim().length > 140
    ) {
      return res.status(400).json({
        success: false,
        message: "Message must contain 1–140 characters",
      });
    }

    const crossing = await Crossing.findOne({
      _id: crossingId,
      isActive: true,
    }).select("_id");

    if (!crossing) {
      return res.status(404).json({
        success: false,
        message: "Crossing not found",
      });
    }

    const message = await Message.create({
      crossingId,
      reporterId,
      type,
      text: text.trim(),
    });

    const publicMessage = {
      id: message._id,
      type: message.type,
      text: message.text,
      createdAt: message.createdAt,
      author: "Anonymous commuter",
    };
    broadcastChatMessage(crossingId, publicMessage);

    return res.status(201).json({
      success: true,
      message: {
        ...publicMessage,
        author: "You · Anonymous",
        isOwn: true,
      },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getMessages,
  createMessage,
};
