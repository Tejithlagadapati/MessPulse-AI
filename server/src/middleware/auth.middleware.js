const jwt = require("jsonwebtoken");
const ApiError = require("../utils/ApiError");

function authenticate(req, res, next) {
    const [scheme, token] = (req.get("authorization") || "").split(" ");
    if (scheme !== "Bearer" || !token) return next(new ApiError(401, "Authentication required", "UNAUTHORIZED"));
    if (!process.env.JWT_SECRET) return next(new ApiError(500, "Authentication is not configured", "CONFIGURATION_ERROR"));
    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
        if (!payload.sub || !["STUDENT", "KITCHEN_STAFF", "ADMIN"].includes(payload.role)) throw new Error("Invalid token claims");
        req.auth = { userId: payload.sub, role: payload.role, hostelId: payload.hostelId || null };
        next();
    } catch (_error) {
        next(new ApiError(401, "Invalid or expired token", "INVALID_TOKEN"));
    }
}

function authorize(...roles) {
    return (req, res, next) => req.auth && roles.includes(req.auth.role)
        ? next()
        : next(new ApiError(403, "You are not authorized to access this resource", "FORBIDDEN"));
}

module.exports = { authenticate, authorize };
