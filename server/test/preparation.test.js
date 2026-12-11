const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret-long-enough-for-preparation-tests";
process.env.PREPARATION_CURRENT_CHECKIN_WEIGHT = "0.6";
process.env.PREPARATION_HISTORICAL_TURNOUT_WEIGHT = "0.4";
process.env.PREPARATION_SAFETY_BUFFER = "0.1";
process.env.PREPARATION_SERVING_SIZES_KG = JSON.stringify({ Rice: 0.2, Dal: 0.15 });

const Meal = require("../src/models/Meal");
const CheckIn = require("../src/models/CheckIn");
const KitchenRecord = require("../src/models/KitchenRecord");
const app = require("../src/app");
const hostelA = "64b000000000000000000001";
const hostelB = "64b000000000000000000002";
const targetId = "64b000000000000000000101";
const pastActualId = "64b000000000000000000102";
const pastProxyId = "64b000000000000000000103";
const zeroId = "64b000000000000000000104";
const otherHostelId = "64b000000000000000000105";
const meals = new Map();
const checkIns = [];
const kitchenRecords = [];
let server;
let base;

function token(role, sub, hostelId = null) {
    return jwt.sign({ role, hostelId }, process.env.JWT_SECRET, { subject: sub, expiresIn: "1h" });
}
function makeMeal(_id, { hostelId = hostelA, date, dishes = ["Rice", "Dal"], mealType = "LUNCH", status = "CLOSED" } = {}) {
    return { _id, hostelId, date, dishes, mealType, status };
}

before(async () => {
    meals.set(targetId, makeMeal(targetId, { date: "2026-12-20", status: "OPEN" }));
    meals.set(pastActualId, makeMeal(pastActualId, { date: "2026-12-18", dishes: ["Rice"] }));
    meals.set(pastProxyId, makeMeal(pastProxyId, { date: "2026-12-19", dishes: ["Rice"] }));
    meals.set(zeroId, makeMeal(zeroId, { date: "2026-12-21", dishes: ["Rice", "Dal"], mealType: "BREAKFAST" }));
    meals.set(otherHostelId, makeMeal(otherHostelId, { hostelId: hostelB, date: "2026-12-20" }));

    for (let i = 0; i < 10; i += 1) checkIns.push({ mealId: targetId, status: "EAT" });
    for (let i = 0; i < 2; i += 1) checkIns.push({ mealId: targetId, status: "SKIP" });
    for (let i = 0; i < 4; i += 1) checkIns.push({ mealId: pastActualId, status: "EAT" });
    for (let i = 0; i < 3; i += 1) checkIns.push({ mealId: pastActualId, status: "SKIP" });
    for (let i = 0; i < 6; i += 1) checkIns.push({ mealId: pastProxyId, status: "EAT" });

    kitchenRecords.push({ mealId: pastActualId, preparedQuantityKg: 2, leftoverQuantityKg: 0.4, dishes: [{ dishName: "Rice", preparedQuantityKg: 2, leftoverQuantityKg: 0.4 }] });
    Meal.findOne = async (query) => [...meals.values()].find((meal) => Object.entries(query).every(([key, value]) => String(meal[key]) === String(value))) || null;
    Meal.find = (query) => ({
        sort() { return { limit: async () => [...meals.values()].filter((meal) => meal.hostelId === query.hostelId && meal.mealType === query.mealType && meal.status === query.status && meal.date < query.date.$lt) }; }
    });
    CheckIn.countDocuments = async ({ mealId, status }) => checkIns.filter((item) => String(item.mealId) === String(mealId) && item.status === status).length;
    CheckIn.find = async ({ mealId, status }) => checkIns.filter((item) => mealId.$in.some((id) => String(id) === String(item.mealId)) && item.status === status);
    KitchenRecord.find = async ({ mealId }) => kitchenRecords.filter((item) => mealId.$in.some((id) => String(id) === String(item.mealId)));
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => { await new Promise((resolve) => server.close(resolve)); });

async function request(mealId, auth) {
    const response = await fetch(`${base}/api/preparation/recommendations/${mealId}`, { headers: { authorization: `Bearer ${auth}` } });
    return { status: response.status, json: await response.json() };
}

test("recommendations combine current EAT and historical actual/proxy turnout deterministically", async () => {
    const result = await request(targetId, token("ADMIN", "admin"));
    assert.equal(result.status, 200);
    const data = result.json.data.recommendations;
    // Historical actual turnout is 8 (0.8 kg served / 0.1 kg per serving); proxy turnout is 6.
    assert.equal(data.historicalTurnout, 7);
    assert.equal(data.historicalSourceCounts.actualAttendance, 1);
    assert.equal(data.historicalSourceCounts.eatCheckIns, 1);
    assert.equal(data.currentEatCount, 10);
    assert.equal(data.expectedAttendance, 8.8);
    assert.deepEqual(data.appliedWeights, { currentCheckIns: 0.6, historicalTurnout: 0.4 });
    assert.equal(data.safetyBuffer, 0.1);
    assert.equal(data.dishes[0].recommendedQuantityKg, 1.936);
    assert.equal(data.dishes[1].recommendedQuantityKg, 1.452);
    assert.match(data.explanation, /SKIP check-ins are excluded|current EAT check-ins/);
});

test("insufficient history falls back to current EAT count; missing serving sizes are explicit", async () => {
    process.env.PREPARATION_SERVING_SIZES_KG = JSON.stringify({ Rice: 0.2 });
    const response = await request(zeroId, token("KITCHEN_STAFF", "staff", hostelA));
    assert.equal(response.status, 200);
    const data = response.json.data.recommendations;
    assert.equal(data.historicalTurnout, null);
    assert.equal(data.appliedWeights.currentCheckIns, 1);
    assert.equal(data.appliedWeights.historicalTurnout, 0);
    assert.equal(data.expectedAttendance, 0);
    assert.equal(data.dishes[0].recommendedQuantityKg, 0);
    assert.equal(data.dishes[1].status, "MISSING_SERVING_SIZE");
    assert.equal(data.dishes[1].recommendedQuantityKg, null);
});

test("students are denied and kitchen staff cannot request another hostel's meal", async () => {
    assert.equal((await request(targetId, token("STUDENT", "student", hostelA))).status, 403);
    assert.equal((await request(otherHostelId, token("KITCHEN_STAFF", "staff-a", hostelA))).status, 404);
    assert.equal((await request(otherHostelId, token("ADMIN", "admin"))).status, 200);
});
