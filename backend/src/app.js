const express = require("express");
const cors = require("cors");
const crossingRoutes = require("./routes/crossing.routes");
const errorHandler = require("./middleware/error.middleware");
const app = express();

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

app.use("/api/crossing", crossingRoutes);
app.use(errorHandler);
module.exports = app;
