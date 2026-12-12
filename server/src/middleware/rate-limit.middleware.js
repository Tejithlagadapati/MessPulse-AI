const ApiError = require("../utils/ApiError");

function createRateLimiter({ limit, windowMs, code = "RATE_LIMITED", message = "Too many requests" }) {
    const clients = new Map();
    const middleware = (req, res, next) => {
        const now = Date.now();
        const key = req.ip || req.socket?.remoteAddress || "unknown";
        let state = clients.get(key);
        if (!state || state.resetAt <= now) state = { count: 0, resetAt: now + windowMs };
        state.count += 1;
        clients.set(key, state);
        if (clients.size > 10000) {
            for (const [client, value] of clients) if (value.resetAt <= now) clients.delete(client);
            while (clients.size > 10000) clients.delete(clients.keys().next().value);
        }
        const remaining = Math.max(0, limit - state.count);
        res.setHeader("RateLimit-Limit", String(limit));
        res.setHeader("RateLimit-Remaining", String(remaining));
        res.setHeader("RateLimit-Reset", String(Math.ceil(state.resetAt / 1000)));
        if (state.count > limit) {
            res.setHeader("Retry-After", String(Math.max(1, Math.ceil((state.resetAt - now) / 1000))));
            return next(new ApiError(429, message, code));
        }
        next();
    };
    middleware.reset = () => clients.clear();
    return middleware;
}

const loginRateLimiter = createRateLimiter({ limit: 10, windowMs: 15 * 60 * 1000, code: "LOGIN_RATE_LIMITED", message: "Too many login attempts. Try again later." });
const digestRateLimiter = createRateLimiter({ limit: 8, windowMs: 10 * 60 * 1000, code: "AI_RATE_LIMITED", message: "Too many feedback digest requests. Try again later." });

module.exports = { createRateLimiter, loginRateLimiter, digestRateLimiter };
