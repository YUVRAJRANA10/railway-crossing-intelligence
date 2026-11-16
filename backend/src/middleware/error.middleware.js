function errorHandler(err, req, res, next) {

    console.error("API Error:", err.message);

    const status = err.status || 500;

    if (err.code === 11000) {
        return res.status(409).json({
            success: false,
            message: "Your gate report could not be saved because a duplicate report was detected. Refresh and try again.",
            source: "database"
        });
    }

    if (status === 429) {

        return res.status(429).json({
            success: false,
            message: "RailRadar API rate limit reached",
            source: err.source || "server"
        });
    }

    if (status === 503) {

        return res.status(503).json({
            success: false,
            message: "RailRadar service is currently unavailable",
            source: err.source || "server"
        });
    }

    return res.status(status).json({
        success: false,
        message: status >= 500 ? "Something went wrong. Please try again shortly." : err.message,
        source: err.source || "server"
    });
}

module.exports = errorHandler;
