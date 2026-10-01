const express = require("express");
const cors = require("cors");
const crossingRoutes = require("./routes/crossing.routes");

const app = express();

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

app.use("/api/crossing", crossingRoutes);

module.exports = app;
