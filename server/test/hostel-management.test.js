const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret-long-enough-for-hostel-management";
const Hostel = require("../src/models/Hostel");
const Meal = require("../src/models/Meal");
const KitchenRecord = require("../src/models/KitchenRecord");
const app = require("../src/app");

const h1 = "64b000000000000000000001";
const h2 = "64b000000000000000000002";
const mealId = "64b000000000000000000101";
const hostels = new Map();
let active = true;
let server;
let base;

function token(role, hostelId = null) {
    return jwt.sign({ role, hostelId }, process.env.JWT_SECRET, { subject: `${role.toLowerCase()}-id`, expiresIn: "1h" });
}
function doc(data) {
    return {
        ...data,
        save: async function save() { hostels.set(String(this._id), this); return this; },
        toJSON() { const { save, ...rest } = this; return rest; }
    };
}
function matches(item, query) {
    return Object.entries(query).every(([key, value]) => String(item[key]) === String(value));
}

before(async () => {
    hostels.set(h1, doc({ _id: h1, name: "Maple", location: "North", status: "ACTIVE" }));
    hostels.set(h2, doc({ _id: h2, name: "Cedar", location: "South", status: "ACTIVE" }));
    Hostel.countDocuments = async (query) => [...hostels.values()].filter((item) => matches(item, query)).length;
    Hostel.find = (query) => {
        let projection;
        let skip = 0;
        let limit = Infinity;
        const q = {
            select(value) { projection = value; return this; },
            sort() { return this; },
            skip(value) { skip = value; return this; },
            limit(value) { limit = value; return this; },
            lean: async () => [...hostels.values()].filter((item) => matches(item, query)).map((item) => {
                const fields = projection.split(" ");
                return Object.fromEntries(fields.filter((field) => field in item).map((field) => [field, item[field]]));
            }).slice(skip, skip + limit)
        };
        return q;
    };
    Hostel.create = async (data) => {
        if ([...hostels.values()].some((item) => item.name.toLowerCase() === data.name.toLowerCase())) {
            const error = new Error("duplicate"); error.code = 11000; throw error;
        }
        const item = doc({ ...data, _id: `64b00000000000000000000${hostels.size + 1}`, status: "ACTIVE" });
        hostels.set(String(item._id), item);
        return item;
    };
    Hostel.findById = async (id) => hostels.get(String(id)) || null;
    Hostel.findOne = async (query) => [...hostels.values()].find((item) => matches(item, query)) || null;
    Meal.findById = async (id) => id === mealId ? { _id: mealId, hostelId: h1 } : null;
    Meal.findOne = async (query) => query._id === mealId && (!query.hostelId || String(query.hostelId) === h1)
        ? { _id: mealId, hostelId: h1, date: "2026-12-12", mealType: "LUNCH", status: "CLOSED", dishes: ["Rice"] }
        : null;
    KitchenRecord.create = async (data) => data;
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => { await new Promise((resolve) => server.close(resolve)); });

async function request(path, { method = "GET", auth, body } = {}) {
    const response = await fetch(`${base}${path}`, {
        method,
        headers: { ...(auth ? { authorization: `Bearer ${auth}` } : {}), ...(body ? { "content-type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined
    });
    return { status: response.status, json: await response.json() };
}

test("public listing stays active-only; admin can list inactive hostels", async () => {
    hostels.get(h2).status = "INACTIVE";
    const publicList = await request("/api/hostels");
    assert.deepEqual(publicList.json.data.hostels.map(({ _id }) => _id), [h1]);
    const adminList = await request("/api/hostels?includeInactive=true", { auth: token("ADMIN") });
    assert.equal(adminList.json.data.hostels.length, 2);
    assert.ok("location" in adminList.json.data.hostels[0]);
    assert.equal((await request("/api/hostels?includeInactive=true")).status, 401);
    assert.equal((await request("/api/hostels?includeInactive=true", { auth: token("STUDENT") })).status, 403);
    const adminPage = await request("/api/hostels?includeInactive=true&page=2&limit=1", { auth: token("ADMIN") });
    assert.equal(adminPage.json.data.hostels.length, 1);
    assert.equal(adminPage.json.data.pagination.totalItems, 2);
    assert.equal((await request("/api/hostels?page=1&limit=101")).status, 400);
    hostels.get(h2).status = "ACTIVE";
});

test("admin can create and update hostels; duplicate names ignore case", async () => {
    const created = await request("/api/hostels", { method: "POST", auth: token("ADMIN"), body: { name: "Birch", location: "East" } });
    assert.equal(created.status, 201);
    assert.equal((await request("/api/hostels", { method: "POST", auth: token("ADMIN"), body: { name: "bIRCH", location: "Other" } })).json.error.code, "DUPLICATE_HOSTEL_NAME");
    assert.equal((await request(`/api/hostels/${created.json.data.hostel._id}`, { method: "PATCH", auth: token("ADMIN"), body: { location: "West" } })).json.data.hostel.location, "West");
    assert.equal((await request("/api/hostels", { method: "POST", auth: token("KITCHEN_STAFF", h1), body: { name: "Elm", location: "South" } })).status, 403);
});

test("status transitions and invalid identifiers or payloads are rejected", async () => {
    assert.equal((await request("/api/hostels/nope", { method: "PATCH", auth: token("ADMIN"), body: { name: "x" } })).status, 400);
    assert.equal((await request(`/api/hostels/${h1}`, { method: "PATCH", auth: token("ADMIN"), body: { status: "INACTIVE" } })).status, 400);
    const inactive = await request(`/api/hostels/${h1}/status`, { method: "PATCH", auth: token("ADMIN"), body: { status: "INACTIVE" } });
    assert.equal(inactive.status, 200);
    assert.equal((await request(`/api/hostels/${h1}/status`, { method: "PATCH", auth: token("ADMIN"), body: { status: "INACTIVE" } })).json.error.code, "INVALID_HOSTEL_TRANSITION");
    assert.equal((await request(`/api/hostels/${h1}/status`, { method: "PATCH", auth: token("ADMIN"), body: { status: "ACTIVE" } })).status, 200);
});

test("inactive hostels block meal and kitchen writes while historical reads remain available", async () => {
    hostels.get(h1).status = "INACTIVE";
    const registration = await request("/api/auth/register", { method: "POST", body: { name: "New Student", email: "new@example.com", password: "password123", hostelId: h1 } });
    assert.equal(registration.json.error.code, "INVALID_HOSTEL");
    const mealResponse = await request("/api/meals", { method: "POST", auth: token("KITCHEN_STAFF", h1), body: { date: "2026-12-12", mealType: "LUNCH", hostelId: h1, dishes: ["Rice"], cutoffTime: "2026-12-12T10:00:00Z" } });
    assert.equal(mealResponse.json.error.code, "INVALID_HOSTEL");
    const oldMealUpdate = await request(`/api/meals/${mealId}`, { method: "PATCH", auth: token("KITCHEN_STAFF", h1), body: { dishes: ["New Rice"] } });
    assert.equal(oldMealUpdate.json.error.code, "HOSTEL_INACTIVE");
    const recordResponse = await request("/api/kitchen/records", { method: "POST", auth: token("KITCHEN_STAFF", h1), body: { mealId, preparedQuantityKg: 3, leftoverQuantityKg: 1 } });
    assert.equal(recordResponse.json.error.code, "HOSTEL_INACTIVE");
    const historicalMeal = await request(`/api/meals/${mealId}`, { auth: token("KITCHEN_STAFF", h1) });
    assert.equal(historicalMeal.status, 200);
    hostels.get(h1).status = "ACTIVE";
});
