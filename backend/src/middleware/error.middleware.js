function errorHandler(err, req, res, next) {

    console.error("API Error:", err.message);

    const status = err.status || 500;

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
        message: "Something went wrong",
        source: err.source || "server"
    });
}

module.exports = errorHandler;