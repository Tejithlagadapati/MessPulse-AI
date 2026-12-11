const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret-long-enough-for-tests";
process.env.JWT_EXPIRES_IN = "1h";
const User = require("../src/models/User");
const Hostel = require("../src/models/Hostel");
const app = require("../src/app");
const users = new Map();
const hostelId = "64b000000000000000000001";
let server;
let base;

before(async () => {
    Hostel.findOne = async ({ _id, status }) => _id === hostelId && status === "ACTIVE" ? { _id: hostelId } : null;
    User.create = async (data) => {
        if (users.has(data.email)) {
            const error = new Error("duplicate"); error.code = 11000; throw error;
        }
        const user = { ...data, _id: `${users.size + 1}` };
        user.toJSON = () => ({ id: user._id, name: user.name, email: user.email, role: user.role, hostelId: user.hostelId });
        users.set(data.email, user);
        return user;
    };
    User.findOne = (query) => ({ select: async () => {
        const user = users.get(query.email);
        return user || null;
    } });
    User.findById = async (id) => [...users.values()].find((user) => user._id === id) || null;
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => { await new Promise((resolve) => server.close(resolve)); });

async function request(path, { method = "GET", body, token } = {}) {
    const response = await fetch(`${base}${path}`, {
        method,
        headers: { ...(body ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: body ? JSON.stringify(body) : undefined
    });
    return { status: response.status, json: await response.json() };
}

test("registration creates a student account and never returns the hash", async () => {
    const result = await request("/api/auth/register", { method: "POST", body: { name: "A Student", email: "STUDENT@example.com", password: "password123", hostelId } });
    assert.equal(result.status, 201);
    assert.equal(result.json.data.user.email, "student@example.com");
    assert.equal(result.json.data.user.role, "STUDENT");
    assert.equal("password" in result.json.data.user, false);
    assert.ok(result.json.data.token);
    assert.notEqual(users.get("student@example.com").password, "password123");
    assert.equal(await bcrypt.compare("password123", users.get("student@example.com").password), true);
});

test("duplicate registration returns a conflict", async () => {
    const result = await request("/api/auth/register", { method: "POST", body: { name: "Again", email: "student@example.com", password: "password123", hostelId } });
    assert.equal(result.status, 409);
    assert.equal(result.json.error.code, "DUPLICATE_EMAIL");
});

test("invalid registration data is rejected", async () => {
    const result = await request("/api/auth/register", { method: "POST", body: { name: "", email: "bad", password: "short", hostelId, role: "ADMIN" } });
    assert.equal(result.status, 400);
    assert.equal(result.json.error.code, "VALIDATION_ERROR");
});

test("login succeeds and incorrect credentials use a generic response", async () => {
    const success = await request("/api/auth/login", { method: "POST", body: { email: "student@example.com", password: "password123" } });
    assert.equal(success.status, 200);
    assert.ok(success.json.data.token);
    assert.equal("password" in success.json.data.user, false);
    const wrong = await request("/api/auth/login", { method: "POST", body: { email: "student@example.com", password: "incorrect" } });
    const missing = await request("/api/auth/login", { method: "POST", body: { email: "absent@example.com", password: "incorrect" } });
    assert.equal(wrong.status, 401);
    assert.deepEqual(wrong.json, missing.json);
});

test("protected endpoint rejects missing and invalid tokens", async () => {
    assert.equal((await request("/api/auth/me")).status, 401);
    assert.equal((await request("/api/auth/me", { token: "garbage" })).status, 401);
});

test("protected endpoint rejects expired tokens", async () => {
    const expired = jwt.sign({ role: "STUDENT", hostelId }, process.env.JWT_SECRET, { subject: "1", expiresIn: "-1s" });
    const result = await request("/api/auth/me", { token: expired });
    assert.equal(result.status, 401);
    assert.equal(result.json.error.code, "INVALID_TOKEN");
});

test("me authenticates and role restriction blocks students", async () => {
    const login = await request("/api/auth/login", { method: "POST", body: { email: "student@example.com", password: "password123" } });
    assert.equal((await request("/api/auth/me", { token: login.json.data.token })).status, 200);
    const denied = await request("/api/auth/protected-test", { token: login.json.data.token });
    assert.equal(denied.status, 403);
    const adminToken = jwt.sign({ role: "ADMIN", hostelId: null }, process.env.JWT_SECRET, { subject: "admin-id", expiresIn: "1h" });
    assert.equal((await request("/api/auth/protected-test", { token: adminToken })).status, 200);
});
