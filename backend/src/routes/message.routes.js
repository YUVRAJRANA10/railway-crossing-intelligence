const express = require("express");
const {
  optionalAuth,
} = require("../middleware/optionalAuth.middleware");
const {
  getMessages,
  createMessage,
} = require("../controllers/message.controller");

const { requireAuth } = require("../middleware/auth.middleware");

const router = express.Router();

// Public: anyone can read commuter messages.
router.get("/:crossingId", optionalAuth, getMessages);

// Authenticated: only signed-in users can send messages.
router.post("/:crossingId", requireAuth, createMessage);

module.exports = router;