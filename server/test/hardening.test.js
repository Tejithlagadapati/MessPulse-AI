const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

process.env.JWT_SECRET = "test-secret-long-enough-for-hardening";
const app = require("../src/app");
const { loginRateLimiter, digestRateLimiter, createRateLimiter } = require("../src/middleware/rate-limit.middleware");
const { shutdown } = require("../server");
const { errorHandler } = require("../src/middleware/error.middleware");
let server;
let base;

before(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => { await new Promise((resolve) => server.close(resolve)); });

test("login and digest routes enforce per-client rate limits", async () => {
    loginRateLimiter.reset();
    for (let attempt = 0; attempt < 10; attempt += 1) {
        const response = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
        assert.equal(response.status, 400);
    }
    const loginLimited = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    assert.equal(loginLimited.status, 429);
    assert.equal((await loginLimited.json()).error.code, "LOGIN_RATE_LIMITED");

    digestRateLimiter.reset();
    const adminToken = jwt.sign({ role: "ADMIN", hostelId: null }, process.env.JWT_SECRET, { subject: "admin", expiresIn: "1h" });
    for (let attempt = 0; attempt < 8; attempt += 1) {
        const response = await fetch(`${base}/api/feedback/meal/invalid/digest`, { headers: { authorization: `Bearer ${adminToken}` } });
        assert.equal(response.status, 400);
    }
    const digestLimited = await fetch(`${base}/api/feedback/meal/invalid/digest`, { headers: { authorization: `Bearer ${adminToken}` } });
    assert.equal(digestLimited.status, 429);
    assert.equal((await digestLimited.json()).error.code, "AI_RATE_LIMITED");
});

test("rate limiter has bounded windows and standard response headers", async () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });
    const headers = {};
    const req = { ip: "test-client" };
    const res = { setHeader(name, value) { headers[name] = value; } };
    let error;
    limiter(req, res, (value) => { error = value; });
    assert.equal(error, undefined);
    limiter(req, res, (value) => { error = value; });
    assert.equal(error.status, 429);
    assert.equal(headers["RateLimit-Limit"], "1");
    assert.ok(Number(headers["Retry-After"]) > 0);
});

test("API adds security and request correlation headers and keeps errors generic", async () => {
    const health = await fetch(`${base}/api/health`);
    assert.ok(health.headers.get("x-request-id"));
    assert.equal(health.headers.get("x-content-type-options"), "nosniff");
    assert.equal(health.headers.get("x-frame-options"), "DENY");
    assert.equal(health.headers.get("referrer-policy"), "no-referrer");
    const invalidJson = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
    const body = await invalidJson.json();
    assert.equal(invalidJson.status, 400);
    assert.equal(body.error.code, "INVALID_JSON");
    assert.equal("stack" in body, false);
});

test("unexpected error logs and responses omit sensitive messages and stacks", () => {
    const originalError = console.error;
    let log = "";
    let response;
    const res = {
        headersSent: false,
        status() { return this; },
        json(value) { response = value; }
    };
    console.error = (value) => { log += String(value); };
    try {
        errorHandler(new Error("mongodb://private-user:private-password@internal-host"), { requestId: "test-request", method: "GET" }, res, () => {});
    } finally {
        console.error = originalError;
    }
    assert.equal(response.error.message, "Internal server error");
    assert.equal(JSON.stringify(response).includes("private-password"), false);
    assert.equal(log.includes("private-password"), false);
    assert.equal(log.includes("stack"), false);
});

test("graceful shutdown closes the listener and disconnects MongoDB", async () => {
    const originalDisconnect = mongoose.disconnect;
    let disconnected = false;
    mongoose.disconnect = async () => { disconnected = true; };
    const testServer = app.listen(0);
    await new Promise((resolve) => testServer.once("listening", resolve));
    try {
        await shutdown(testServer, "TEST", 1000);
        assert.equal(disconnected, true);
        assert.equal(testServer.listening, false);
    } finally {
        mongoose.disconnect = originalDisconnect;
    }
});
