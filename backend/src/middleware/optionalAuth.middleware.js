const { getAuth } = require("firebase-admin/auth");
const { getApps } = require("firebase-admin/app");

async function optionalAuth(req, res, next) {
  try {
    const authorization = req.headers.authorization;

    // Anonymous reads are allowed.
    if (!authorization) {
      return next();
    }

    if (!authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Invalid authorization header.",
      });
    }

    const token = authorization.slice(7).trim();

    if (!token || getApps().length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    const decodedToken = await getAuth(getApps()[0]).verifyIdToken(token);

    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email || null,
      name: decodedToken.name || null,
    };

    return next();
  } catch (error) {
    console.error("Optional Firebase authentication failed:", error.message);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token.",
    });
  }
}

module.exports = { optionalAuth };