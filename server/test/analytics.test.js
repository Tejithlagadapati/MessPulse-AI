const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret-long-enough-for-analytics-tests";
const Meal = require("../src/models/Meal");
const CheckIn = require("../src/models/CheckIn");
const KitchenRecord = require("../src/models/KitchenRecord");
const Hostel = require("../src/models/Hostel");
const app = require("../src/app");

const hostelA = "64b000000000000000000001";
const hostelB = "64b000000000000000000002";
const meals = [
    { _id: "64b000000000000000000101", hostelId: hostelA, date: "2026-12-01", mealType: "BREAKFAST", status: "CLOSED" },
    { _id: "64b000000000000000000102", hostelId: hostelA, date: "2026-12-01", mealType: "LUNCH", status: "CLOSED" },
    { _id: "64b000000000000000000103", hostelId: hostelB, date: "2026-12-02", mealType: "DINNER", status: "CLOSED" }
];
const checkins = [
    { mealId: meals[0]._id, status: "EAT" }, { mealId: meals[0]._id, status: "EAT" }, { mealId: meals[0]._id, status: "SKIP" },
    { mealId: meals[2]._id, status: "SKIP" }
];
const records = [
    { mealId: meals[0]._id, preparedQuantityKg: 10, leftoverQuantityKg: 2, actualAttendance: 7, shortageOccurred: true, shortageDetails: "Rice ran low" },
    { mealId: meals[1]._id, preparedQuantityKg: 6, leftoverQuantityKg: 1, shortageOccurred: false }
];
let server;
let base;
let pipelineCalls = 0;

function token(role, hostelId = null) {
    return jwt.sign({ role, hostelId }, process.env.JWT_SECRET, { subject: role.toLowerCase(), expiresIn: "1h" });
}
function matches(meal, query) {
    if (query.hostelId && String(meal.hostelId) !== String(query.hostelId)) return false;
    return meal.date >= query.date.$gte && meal.date <= query.date.$lte && (!query.mealType || meal.mealType === query.mealType);
}

before(async () => {
    Meal.aggregate = async (pipeline) => {
        pipelineCalls += 1;
        const matchStage = pipeline.find((stage) => stage.$match).$match;
        const matched = meals.filter((meal) => matches(meal, matchStage));
        return matched.map((meal) => ({
            ...meal,
            responseCounts: Object.entries(checkins.filter((item) => item.mealId === meal._id).reduce((counts, item) => {
                counts[item.status] = (counts[item.status] || 0) + 1; return counts;
            }, {})).map(([_id, count]) => ({ _id, count })),
            kitchenRecord: records.find((record) => record.mealId === meal._id)
        }));
    };
    Meal.collection = { name: "meals" };
    CheckIn.collection = { name: "checkins" };
    KitchenRecord.collection = { name: "kitchenrecords" };
    Hostel.aggregate = async () => [
        { _id: hostelA, name: "Maple", status: "ACTIVE" },
        { _id: "64b000000000000000000004", name: "Inactive House", status: "INACTIVE" }
    ].filter((hostel) => hostel.status === "ACTIVE");
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => { await new Promise((resolve) => server.close(resolve)); });

async function request(path, role = "ADMIN", hostelId = null) {
    const response = await fetch(`${base}${path}`, { headers: { authorization: `Bearer ${token(role, hostelId)}` } });
    return { status: response.status, json: await response.json() };
}
const range = "from=2026-12-01&to=2026-12-02";

test("participation reports EAT and SKIP separately by meal and date", async () => {
    const result = await request(`/api/analytics/participation?${range}`);
    const data = result.json.data.participation;
    assert.equal(result.status, 200);
    assert.deepEqual([data.plannedEatResponses, data.plannedSkipResponses, data.totalResponses], [2, 2, 4]);
    assert.equal(data.meals.length, 3);
    assert.deepEqual(data.dateWise.map(({ date, totalResponses }) => [date, totalResponses]), [["2026-12-01", 3], ["2026-12-02", 1]]);
    assert.equal(data.meals[0].plannedEatResponses, 2);
    assert.equal(JSON.stringify(data).includes("actualAttendance"), false);
    assert.equal(pipelineCalls > 0, true);
});

test("date, hostel, and meal type filters apply to participation and meal analytics", async () => {
    const participation = await request(`/api/analytics/participation?${range}&hostelId=${hostelA}&mealType=BREAKFAST`);
    assert.equal(participation.json.data.participation.meals.length, 1);
    assert.equal(participation.json.data.participation.totalResponses, 3);
    const mealsResult = await request(`/api/analytics/meals?${range}&hostelId=${hostelA}`);
    const rows = mealsResult.json.data.meals;
    assert.equal(rows.length, 2);
    assert.equal(rows[0].estimatedAttendance, null);
    assert.equal(rows[0].plannedEatResponses, 2);
    assert.equal(rows[0].actualAttendance, 7);
    assert.equal(rows[1].actualAttendance, null);
    assert.equal(rows[1].preparedQuantityKg, 6);
    assert.equal(rows[0].servedQuantityKg, 8);
    assert.equal(rows[0].leftoverQuantityKg, 2);
    assert.equal(rows[0].shortageDetails, "Rice ran low");
});

test("kitchen analytics totals are meal-based and labels leftovers as estimated waste", async () => {
    const result = await request(`/api/analytics/kitchen?${range}&hostelId=${hostelA}`, "KITCHEN_STAFF", hostelA);
    const data = result.json.data.kitchen;
    assert.equal(data.preparedQuantityKg, 16);
    assert.equal(data.servedQuantityKg, 13);
    assert.equal(data.leftoverQuantityKg, 3);
    assert.equal(data.estimatedWasteQuantityKg, 3);
    assert.match(data.estimatedWasteSemantics, /does not confirm food was discarded/i);
    assert.equal(data.shortageMealCount, 1);
    assert.equal(data.dateWise.length, 1);
});

test("hostel comparison is admin-only and includes active hostels with separate metrics", async () => {
    const result = await request(`/api/analytics/hostels?${range}`);
    const rows = result.json.data.hostels;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].hostelName, "Maple");
    assert.equal(rows[0].plannedEatResponses, 2);
    assert.equal(rows[0].estimatedAttendance, null);
    assert.equal(rows[0].recordedActualAttendanceCount, 1);
    assert.equal(rows[0].recordedActualAttendanceTotal, 7);
    assert.equal(rows[0].preparedQuantityKg, 16);
    assert.equal((await request(`/api/analytics/hostels?${range}`, "KITCHEN_STAFF", hostelA)).status, 403);
});

test("empty ranges return zero totals and missing attendance remains null", async () => {
    const empty = await request("/api/analytics/meals?from=2026-12-03&to=2026-12-04");
    assert.deepEqual(empty.json.data.meals, []);
    const missing = await request(`/api/analytics/meals?${range}&hostelId=${hostelA}`);
    assert.equal(missing.json.data.meals[1].actualAttendance, null);
});

test("kitchen staff cannot override hostel scope; students and invalid filters are rejected", async () => {
    assert.equal((await request(`/api/analytics/meals?${range}&hostelId=${hostelB}`, "KITCHEN_STAFF", hostelA)).status, 403);
    assert.equal((await request(`/api/analytics/participation?${range}`, "STUDENT", hostelA)).status, 403);
    assert.equal((await request("/api/analytics/kitchen?from=2026-02-30&to=2026-03-01")).status, 400);
    assert.equal((await request("/api/analytics/meals?from=2026-12-03&to=2026-12-01")).status, 400);
    assert.equal((await request(`/api/analytics/participation?${range}&mealType=BRUNCH`)).status, 400);
    assert.equal((await request(`/api/analytics/meals?${range}&hostelId=bad`)).status, 400);
});
