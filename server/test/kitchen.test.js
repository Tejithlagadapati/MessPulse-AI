const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret-long-enough-for-kitchen-tests";
const KitchenRecord = require("../src/models/KitchenRecord");
const Meal = require("../src/models/Meal");
const Hostel = require("../src/models/Hostel");
const app = require("../src/app");
const records = new Map();
const meals = new Map();
const inactiveHostels = new Set();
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
function queryResult(items) {
    let skip = 0; let limit = Infinity;
    return {
        sort() { return this; },
        skip(value) { skip = value; return this; },
        limit(value) { limit = value; return Promise.resolve(items.slice(skip, skip + limit)); },
        then(resolve, reject) { return Promise.resolve(items).then(resolve, reject); }
    };
}

before(async () => {
    meals.set(mealA, { _id: mealA, hostelId: hostelA });
    meals.set(mealB, { _id: mealB, hostelId: hostelB });
    Meal.findById = async (id) => meals.get(String(id)) || null;
    Hostel.findOne = async ({ _id, status }) => status === "ACTIVE" && !inactiveHostels.has(String(_id)) && [hostelA, hostelB].includes(String(_id)) ? { _id } : null;
    KitchenRecord.create = async (data) => {
        const exists = [...records.values()].find((record) => record.mealId === String(data.mealId));
        if (exists) { const error = new Error("duplicate"); error.code = 11000; error.keyPattern = { mealId: 1 }; throw error; }
        return makeRecord({ ...data, mealId: String(data.mealId), hostelId: String(data.hostelId), recordedBy: String(data.recordedBy) });
    };
    const queryRecords = (query) => [...records.values()].filter((record) => Object.entries(query).every(([key, value]) => {
        if (key === "createdAt") return (!value.$gte || record.createdAt >= value.$gte) && (!value.$lte || record.createdAt <= value.$lte);
        return String(record[key]) === String(value);
    }));
    KitchenRecord.countDocuments = async (query) => queryRecords(query).length;
    KitchenRecord.find = (query) => queryResult(queryRecords(query));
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
    const result = await request("/api/kitchen/records", { method: "POST", auth: staff, body: body(mealA, { actualAttendance: 84 }) });
    assert.equal(result.status, 201);
    assert.equal(result.json.data.record.hostelId, hostelA);
    assert.equal(result.json.data.record.recordedBy, staffId);
    assert.equal(result.json.data.record.preparedQuantityKg, 10);
    assert.equal(result.json.data.record.actualAttendance, 84);
});

test("actual attendance can be corrected explicitly and survives unrelated edits", async () => {
    const record = [...records.values()].find((item) => item.mealId === mealA);
    const corrected = await request(`/api/kitchen/records/${record._id}`, { method: "PATCH", auth: staff, body: { actualAttendance: 81 } });
    assert.equal(corrected.status, 200);
    assert.equal(corrected.json.data.record.actualAttendance, 81);
    const edited = await request(`/api/kitchen/records/${record._id}`, { method: "PATCH", auth: staff, body: { notes: "End-of-service note" } });
    assert.equal(edited.status, 200);
    assert.equal(edited.json.data.record.actualAttendance, 81);
    assert.equal((await request(`/api/kitchen/records/${record._id}`, { method: "PATCH", auth: staff, body: { actualAttendance: -1 } })).status, 400);
    assert.equal((await request(`/api/kitchen/records/${record._id}`, { method: "PATCH", auth: staff, body: { actualAttendance: 81.5 } })).status, 400);
    assert.equal((await request(`/api/kitchen/records/${record._id}`, { method: "PATCH", auth: staff, body: { actualAttendance: "81" } })).status, 400);
    assert.equal((await request(`/api/kitchen/records/${record._id}`, { method: "PATCH", auth: student, body: { actualAttendance: 80 } })).status, 403);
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
    const page = await request("/api/kitchen/records?page=2&limit=1", { auth: admin });
    assert.equal(page.json.data.records.length, 1);
    assert.equal(page.json.data.pagination.totalItems, 2);
    const detail = await request(`/api/kitchen/records/${created.json.data.record._id}`, { auth: admin });
    assert.equal(detail.status, 200);
    const edit = await request(`/api/kitchen/records/${created.json.data.record._id}`, { method: "PATCH", auth: staff, body: { notes: "Updated" } });
    assert.equal(edit.status, 404);
    const adminEdit = await request(`/api/kitchen/records/${created.json.data.record._id}`, { method: "PATCH", auth: admin, body: { notes: "Verified" } });
    assert.equal(adminEdit.status, 200);
    assert.equal(adminEdit.json.data.record.actualAttendance, undefined);
    const attendanceEdit = await request(`/api/kitchen/records/${created.json.data.record._id}`, { method: "PATCH", auth: admin, body: { actualAttendance: 120 } });
    assert.equal(attendanceEdit.status, 200);
    assert.equal(attendanceEdit.json.data.record.actualAttendance, 120);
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

test("kitchen staff may read historical records at an inactive hostel but cannot update them", async () => {
    const record = makeRecord({ mealId: mealA, hostelId: hostelA, recordedBy: staffId, preparedQuantityKg: 10, leftoverQuantityKg: 2, shortageOccurred: false });
    inactiveHostels.add(hostelA);
    const read = await request(`/api/kitchen/records/${record._id}`, { auth: staff });
    assert.equal(read.status, 200);
    const update = await request(`/api/kitchen/records/${record._id}`, { method: "PATCH", auth: staff, body: { notes: "Correction" } });
    assert.equal(update.status, 409);
    assert.equal(update.json.error.code, "HOSTEL_INACTIVE");
    inactiveHostels.delete(hostelA);
});
