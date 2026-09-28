const express = require("express");

const crossingRoutes = require("./routes/crossing.routes");

const app = express();

app.use(express.json());

app.use("/api/crossing", crossingRoutes);

module.exports = app;