const express = require("express");

const {
    getCrossingStatus
} = require("../controllers/crossing.controller");

const router = express.Router();

router.get("/status", getCrossingStatus);

module.exports = router;