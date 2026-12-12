const { randomUUID } = require("node:crypto");

function securityHeaders(req, res, next) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
}

function requestContext(req, res, next) {
    req.requestId = randomUUID();
    res.setHeader("X-Request-Id", req.requestId);
    next();
}

module.exports = { securityHeaders, requestContext };
