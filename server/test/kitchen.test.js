const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret-long-enough-for-kitchen-tests";
const KitchenRecord = require("../src/models/KitchenRecord");
const Meal = require("../src/models/Meal");
const app = require("../src/app");
const records = new Map();
const meals = new Map();
const hostelA = "64b000000000000000000001";
const hostelB = "64b000000000000000000002";
const mealA = "64b000000000000000000101";
const mealB = "64b000000000000000000102";
const staffId = "64b000000000000000000201";
const adminId = "64b000000000000000000202";
let server;
let base;

function token(role, subject, hostelId = null) {
    return jwt.sign({ role, hostelId }, process.env.JWT_SECRET, { subject, expiresIn: "1h" });
}
function makeRecord(data) {
    const record = { ...data, _id: `${String(records.size + 1).padStart(24, "0")}`, createdAt: new Date(), save: async function save() { records.set(this._id, this); return this; } };
    records.set(record._id, record);
    return record;
}
function queryResult(items) { return { sort: async () => items }; }

before(async () => {
    meals.set(mealA, { _id: mealA, hostelId: hostelA });
    meals.set(mealB, { _id: mealB, hostelId: hostelB });
    Meal.findById = async (id) => meals.get(String(id)) || null;
    KitchenRecord.create = async (data) => {
        const exists = [...records.values()].find((record) => record.mealId === String(data.mealId));
        if (exists) { const error = new Error("duplicate"); error.code = 11000; error.keyPattern = { mealId: 1 }; throw error; }
        return makeRecord({ ...data, mealId: String(data.mealId), hostelId: String(data.hostelId), recordedBy: String(data.recordedBy) });
    };
    KitchenRecord.find = (query) => queryResult([...records.values()].filter((record) => Object.entries(query).every(([key, value]) => {
        if (key === "createdAt") return (!value.$gte || record.createdAt >= value.$gte) && (!value.$lte || record.createdAt <= value.$lte);
        return String(record[key]) === String(value);
    })));
    KitchenRecord.findOne = async (query) => [...records.values()].find((record) => Object.entries(query).every(([key, value]) => String(record[key]) === String(value))) || null;
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => { await new Promise((resolve) => server.close(resolve)); });

async function request(path, { method = "GET", body, auth } = {}) {
    const response = await fetch(`${base}${path}`, {
        method,
        headers: { ...(body ? { "content-type": "application/json" } : {}), ...(auth ? { authorization: `Bearer ${auth}` } : {}) },
        body: body ? JSON.stringify(body) : undefined
    });
    return { status: response.status, json: await response.json() };
}
const staff = token("KITCHEN_STAFF", staffId, hostelA);
const admin = token("ADMIN", adminId);
const student = token("STUDENT", "student-id", hostelA);
const body = (mealId = mealA, overrides = {}) => ({
    mealId,
    preparedQuantityKg: 10,
    leftoverQuantityKg: 2.5,
    shortageOccurred: false,
    dishes: [{ dishName: "Rice", preparedQuantityKg: 6, leftoverQuantityKg: 1 }],
    ...overrides
});

test("kitchen staff can create a record using meal hostel and authenticated recorder", async () => {
    const result = await request("/api/kitchen/records", { method: "POST", auth: staff, body: body() });
    assert.equal(result.status, 201);
    assert.equal(result.json.data.record.hostelId, hostelA);
    assert.equal(result.json.data.record.recordedBy, staffId);
    assert.equal(result.json.data.record.preparedQuantityKg, 10);
});

test("duplicate records, negative quantities, and excessive leftovers are rejected", async () => {
    const duplicate = await request("/api/kitchen/records", { method: "POST", auth: staff, body: body() });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.json.error.code, "DUPLICATE_KITCHEN_RECORD");
    const negative = await request("/api/kitchen/records", { method: "POST", auth: staff, body: body(mealB, { preparedQuantityKg: -1 }) });
    assert.equal(negative.status, 400);
    const excess = await request("/api/kitchen/records", { method: "POST", auth: staff, body: body(mealB, { preparedQuantityKg: 2, leftoverQuantityKg: 3 }) });
    assert.equal(excess.status, 400);
});

test("kitchen staff are hostel-scoped and students cannot access records", async () => {
    assert.equal((await request("/api/kitchen/records", { method: "POST", auth: staff, body: body(mealB) })).status, 404);
    assert.equal((await request(`/api/kitchen/records?hostelId=${hostelB}`, { auth: staff })).status, 403);
    assert.equal((await request("/api/kitchen/records", { auth: student })).status, 403);
    assert.equal((await request("/api/kitchen/records", { method: "POST", auth: student, body: body(mealB) })).status, 403);
});

test("admins can read records across hostels and update authorized records", async () => {
    const created = await request("/api/kitchen/records", { method: "POST", auth: admin, body: body(mealB) });
    assert.equal(created.status, 201);
    const all = await request("/api/kitchen/records", { auth: admin });
    assert.equal(all.json.data.records.length, 2);
    const detail = await request(`/api/kitchen/records/${created.json.data.record._id}`, { auth: admin });
    assert.equal(detail.status, 200);
    const edit = await request(`/api/kitchen/records/${created.json.data.record._id}`, { method: "PATCH", auth: staff, body: { notes: "Updated" } });
    assert.equal(edit.status, 404);
    const adminEdit = await request(`/api/kitchen/records/${created.json.data.record._id}`, { method: "PATCH", auth: admin, body: { notes: "Verified" } });
    assert.equal(adminEdit.status, 200);
});

test("dashboard calculates prepared, leftover, served, waste, percentage, and meal breakdown", async () => {
    const result = await request("/api/kitchen/records/dashboard", { auth: admin });
    assert.equal(result.status, 200);
    assert.equal(result.json.data.preparedQuantityKg, 20);
    assert.equal(result.json.data.leftoverQuantityKg, 5);
    assert.equal(result.json.data.servedQuantityKg, 15);
    assert.equal(result.json.data.wasteQuantityKg, 5);
    assert.equal(result.json.data.wastePercentage, 25);
    assert.equal(result.json.data.mealWiseBreakdown.length, 2);
    const scoped = await request("/api/kitchen/records/dashboard", { auth: staff });
    assert.equal(scoped.json.data.mealWiseBreakdown.length, 1);
});
