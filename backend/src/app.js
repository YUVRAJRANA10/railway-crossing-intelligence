const express = require("express");
const app = express();


app.use(express.json());
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "Railway Crossing Intelligence API is running"
    });
});

module.exports = app;