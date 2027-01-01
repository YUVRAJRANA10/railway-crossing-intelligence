const { Server } = require("socket.io");
const mongoose = require("mongoose");
const Crossing = require("../models/Crossing");

let io;

function initializeChatSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    socket.on("crossing:join", async (crossingId, acknowledge = () => {}) => {
      try {
        if (!mongoose.isValidObjectId(crossingId)) {
          return acknowledge({ success: false, message: "Invalid crossing ID" });
        }
        const exists = await Crossing.exists({ _id: crossingId, isActive: true });
        if (!exists) return acknowledge({ success: false, message: "Crossing not found" });
        for (const room of socket.rooms) {
          if (room.startsWith("crossing:")) socket.leave(room);
        }
        socket.join(`crossing:${crossingId}`);
        acknowledge({ success: true });
      } catch {
        acknowledge({ success: false, message: "Unable to join crossing chat" });
      }
    });
  });
  return io;
}

function broadcastChatMessage(crossingId, message) {
  io?.to(`crossing:${crossingId}`).emit("chat:message", message);
}

function broadcastReportUpdate(crossingId, payload) {
  io?.to(`crossing:${crossingId}`).emit("report:updated", payload);
}

function broadcastCycleChanged(crossingId, payload) {
  io?.to(`crossing:${crossingId}`).emit("prediction:cycle_changed", payload);
}

module.exports = {
  initializeChatSocket,
  broadcastChatMessage,
  broadcastReportUpdate,
  broadcastCycleChanged,
};
