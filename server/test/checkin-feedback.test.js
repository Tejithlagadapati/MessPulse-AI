const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret-long-enough-for-checkin-feedback";
const Meal = require("../src/models/Meal");
const CheckIn = require("../src/models/CheckIn");
const Feedback = require("../src/models/Feedback");
const Hostel = require("../src/models/Hostel");
const app = require("../src/app");
const meals = new Map();
const checkIns = new Map();
const feedbackItems = new Map();
const studentA = "64b000000000000000000010";
const studentB = "64b000000000000000000011";
const hostelA = "64b000000000000000000001";
const hostelB = "64b000000000000000000002";
const mealOpen = "64b000000000000000000101";
const mealOtherHostel = "64b000000000000000000102";
const mealClosed = "64b000000000000000000103";
const mealFuture = "64b000000000000000000104";
let server;
let base;

function token(role, subject, hostelId) {
    return jwt.sign({ role, hostelId }, process.env.JWT_SECRET, { subject, expiresIn: "1h" });
}
function recordStore(map, id, data) {
    const record = { ...data, _id: id, save: async function save() { map.set(id, this); return this; } };
    map.set(id, record);
    return record;
}
function sorted(records) {
    let skip = 0; let limit = Infinity;
    return {
        sort() { return this; },
        skip(value) { skip = value; return this; },
        limit(value) { limit = value; return Promise.resolve(records.slice(skip, skip + limit)); }
    };
}

before(async () => {
    meals.set(mealOpen, { _id: mealOpen, hostelId: hostelA, dishes: ["Rice", "Dal"], status: "OPEN", cutoffTime: new Date(Date.now() + 60_000) });
    meals.set(mealOtherHostel, { _id: mealOtherHostel, hostelId: hostelB, dishes: ["Rice"], status: "OPEN", cutoffTime: new Date(Date.now() + 60_000) });
    meals.set(mealClosed, { _id: mealClosed, hostelId: hostelA, dishes: ["Rice", "Dal"], status: "CLOSED", cutoffTime: new Date(Date.now() - 60_000) });
    meals.set(mealFuture, { _id: mealFuture, hostelId: hostelA, dishes: ["Rice"], status: "OPEN", cutoffTime: new Date(Date.now() + 60_000) });

    Meal.findOne = async (query) => [...meals.values()].find((meal) => Object.entries(query).every(([key, value]) => String(meal[key]) === String(value))) || null;
    Hostel.findOne = async ({ _id, status }) => status === "ACTIVE" && String(_id) === hostelA ? { _id } : null;
    CheckIn.create = async (data) => {
        const duplicate = [...checkIns.values()].find((item) => item.userId === data.userId && item.mealId === String(data.mealId));
        if (duplicate) { const error = new Error("duplicate"); error.code = 11000; error.keyPattern = { userId: 1, mealId: 1 }; throw error; }
        return recordStore(checkIns, `${String(checkIns.size + 1).padStart(24, "0")}`, { ...data, userId: String(data.userId), mealId: String(data.mealId), hostelId: String(data.hostelId) });
    };
    CheckIn.countDocuments = async (query) => [...checkIns.values()].filter((item) => item.userId === query.userId).length;
    CheckIn.find = (query) => sorted([...checkIns.values()].filter((item) => item.userId === query.userId));
    CheckIn.findOne = async (query) => [...checkIns.values()].find((item) => Object.entries(query).every(([key, value]) => String(item[key]) === String(value))) || null;

    Feedback.create = async (data) => {
        const duplicate = [...feedbackItems.values()].find((item) => item.userId === data.userId && item.mealId === String(data.mealId));
        if (duplicate) { const error = new Error("duplicate"); error.code = 11000; error.keyPattern = { userId: 1, mealId: 1 }; throw error; }
        return recordStore(feedbackItems, `${String(feedbackItems.size + 1).padStart(24, "0")}`, { ...data, userId: String(data.userId), mealId: String(data.mealId), hostelId: String(data.hostelId) });
    };
    Feedback.countDocuments = async (query) => [...feedbackItems.values()].filter((item) => Object.entries(query).every(([key, value]) => String(item[key]) === String(value))).length;
    Feedback.find = (query) => sorted([...feedbackItems.values()].filter((item) => Object.entries(query).every(([key, value]) => String(item[key]) === String(value))));
    Feedback.aggregate = async (pipeline) => {
        const mealMatch = pipeline[0].$match;
        const feedback = [...feedbackItems.values()].filter((item) => String(item.mealId) === String(mealMatch.mealId));
        const dishMap = new Map();
        for (const item of feedback) for (const dish of item.dishRatings || []) {
            const current = dishMap.get(dish.dishName) || { _id: dish.dishName, total: 0, count: 0 };
            current.total += dish.rating; current.count += 1; dishMap.set(dish.dishName, current);
        }
        const facetPipeline = pipeline.find((stage) => stage.$facet).$facet;
        const skip = facetPipeline.feedback.find((stage) => stage.$skip)?.$skip || 0;
        const limit = facetPipeline.feedback.find((stage) => stage.$limit)?.$limit || 20;
        return [{
            stats: feedback.length ? [{ count: feedback.length, total: feedback.reduce((sum, item) => sum + item.overallRating, 0) }] : [],
            dishes: [...dishMap.values()],
            feedback: feedback.slice(skip, skip + limit).map((item) => { const { userId, hostelId, ...safe } = item; return safe; })
        }];
    };
    Feedback.findOne = async (query) => [...feedbackItems.values()].find((item) => Object.entries(query).every(([key, value]) => String(item[key]) === String(value))) || null;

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
const studentToken = (id = studentA, hostel = hostelA) => token("STUDENT", id, hostel);

test("students can submit EAT and SKIP; repeated submissions are rejected and edits work before cutoff", async () => {
    const eat = await request("/api/checkins", { method: "POST", auth: studentToken(), body: { mealId: mealOpen, status: "EAT" } });
    assert.equal(eat.status, 201);
    assert.equal(eat.json.data.checkIn.status, "EAT");
    assert.equal(eat.json.data.checkIn.userId, studentA);
    assert.equal(eat.json.data.checkIn.hostelId, hostelA);
    const duplicate = await request("/api/checkins", { method: "POST", auth: studentToken(), body: { mealId: mealOpen, status: "SKIP" } });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.json.error.code, "DUPLICATE_CHECKIN");
    const skip = await request("/api/checkins", { method: "POST", auth: studentToken(studentB), body: { mealId: mealOpen, status: "SKIP" } });
    assert.equal(skip.status, 201);
    const extra = await request("/api/checkins", { method: "POST", auth: studentToken(), body: { mealId: mealFuture, status: "EAT" } });
    assert.equal(extra.status, 201);
    const updated = await request(`/api/checkins/${eat.json.data.checkIn._id}`, { method: "PATCH", auth: studentToken(), body: { status: "SKIP" } });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.data.checkIn.status, "SKIP");
    const mine = await request("/api/checkins/my", { auth: studentToken() });
    assert.equal(mine.json.data.checkIns.length, 2);
    const checkInPage = await request("/api/checkins/my?page=2&limit=1", { auth: studentToken() });
    assert.equal(checkInPage.json.data.checkIns.length, 1);
    assert.equal(checkInPage.json.data.pagination.totalItems, 2);
});

test("check-ins enforce cutoff, meal state, and hostel ownership", async () => {
    meals.get(mealFuture).cutoffTime = new Date(Date.now() - 1);
    assert.equal((await request("/api/checkins", { method: "POST", auth: studentToken(), body: { mealId: mealFuture, status: "EAT" } })).json.error.code, "CHECKIN_CUTOFF_PASSED");
    assert.equal((await request("/api/checkins", { method: "POST", auth: studentToken(), body: { mealId: mealClosed, status: "EAT" } })).json.error.code, "MEAL_NOT_AVAILABLE");
    assert.equal((await request("/api/checkins", { method: "POST", auth: studentToken(), body: { mealId: mealOtherHostel, status: "EAT" } })).status, 404);
    const nonStudent = await request("/api/checkins/my", { auth: token("ADMIN", "admin", null) });
    assert.equal(nonStudent.status, 403);
});

test("inactive hostels cannot add check-ins but historical reads remain available", async () => {
    Hostel.findOne = async () => null;
    const result = await request("/api/checkins", { method: "POST", auth: studentToken(), body: { mealId: mealOpen, status: "EAT" } });
    assert.equal(result.status, 409);
    assert.equal(result.json.error.code, "HOSTEL_INACTIVE");
    assert.equal((await request("/api/checkins/my", { auth: studentToken() })).status, 200);
    Hostel.findOne = async ({ _id, status }) => status === "ACTIVE" && String(_id) === hostelA ? { _id } : null;
});

test("feedback validates ratings, requires a served meal, and prevents duplicate submissions", async () => {
    const body = { mealId: mealClosed, overallRating: 5, comment: "Great", dishRatings: [{ dishName: "Rice", rating: 4 }] };
    const result = await request("/api/feedback", { method: "POST", auth: studentToken(), body });
    assert.equal(result.status, 201);
    const duplicate = await request("/api/feedback", { method: "POST", auth: studentToken(), body });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.json.error.code, "DUPLICATE_FEEDBACK");
    const invalid = await request("/api/feedback", { method: "POST", auth: studentToken(studentB), body: { ...body, overallRating: 6 } });
    assert.equal(invalid.status, 400);
    const unserved = await request("/api/feedback", { method: "POST", auth: studentToken(studentB), body: { ...body, mealId: mealOpen } });
    assert.equal(unserved.status, 409);
    assert.equal(unserved.json.error.code, "MEAL_NOT_SERVED");
});

test("feedback is private to its author; meal feedback requires authorized and hostel-scoped staff", async () => {
    const own = await request("/api/feedback/my", { auth: studentToken() });
    assert.equal(own.status, 200);
    assert.equal(own.json.data.feedback.length, 1);
    assert.equal(own.json.data.pagination.totalItems, 1);
    assert.equal((await request("/api/feedback/my?page=2&limit=1", { auth: studentToken() })).json.data.feedback.length, 0);
    assert.equal((await request("/api/feedback/meal/" + mealClosed, { auth: studentToken() })).status, 403);
    assert.equal((await request(`/api/feedback/meal/${mealClosed}`, { auth: token("KITCHEN_STAFF", "staff-b", hostelB) })).status, 404);
    const staff = await request(`/api/feedback/meal/${mealClosed}`, { auth: token("KITCHEN_STAFF", "staff-a", hostelA) });
    assert.equal(staff.status, 200);
    assert.equal(staff.json.data.count, 1);
    assert.equal(staff.json.data.pagination.totalItems, 1);
    const feedbackPage = await request(`/api/feedback/meal/${mealClosed}?page=2&limit=1`, { auth: token("KITCHEN_STAFF", "staff-a", hostelA) });
    assert.equal(feedbackPage.json.data.feedback.length, 0);
    assert.equal(feedbackPage.json.data.count, 1);
    assert.equal(staff.json.data.overallAverage, 5);
    assert.equal("userId" in staff.json.data.feedback[0], false);
    const modified = await request(`/api/feedback/${own.json.data.feedback[0]._id}`, { method: "PATCH", auth: studentToken(), body: { overallRating: 3 } });
    assert.equal(modified.status, 200);
    const cannotEditOthers = await request(`/api/feedback/${own.json.data.feedback[0]._id}`, { method: "PATCH", auth: studentToken(studentB), body: { overallRating: 3 } });
    assert.equal(cannotEditOthers.status, 404);
});
