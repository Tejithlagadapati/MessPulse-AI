const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../.env.integration"), quiet: true });

const TEST_DB_NAME = "messpulse_ai_b6_test";
const uri = process.env.MONGODB_TEST_URI;
if (!uri) throw new Error("B6 integration tests require MONGODB_TEST_URI in server/.env.integration; MONGO_URI is never used.");
let parsedUri;
try { parsedUri = new URL(uri); }
catch (_error) { throw new Error("MONGODB_TEST_URI must be a valid MongoDB URI"); }
if (!["mongodb:", "mongodb+srv:"].includes(parsedUri.protocol)) throw new Error("MONGODB_TEST_URI must use mongodb:// or mongodb+srv://");
if (decodeURIComponent(parsedUri.pathname.replace(/^\//, "").split("/")[0]) !== TEST_DB_NAME) {
    throw new Error(`B6 integration tests require the dedicated database named ${TEST_DB_NAME}`);
}
if (process.env.MONGO_URI) {
    try {
        const applicationUri = new URL(process.env.MONGO_URI);
        const applicationDb = decodeURIComponent(applicationUri.pathname.replace(/^\//, "").split("/")[0]);
        if (applicationUri.hostname === parsedUri.hostname && applicationDb === TEST_DB_NAME) {
            throw new Error("B6 integration tests refuse to use the application's database");
        }
    } catch (error) {
        if (error.message === "B6 integration tests refuse to use the application's database") throw error;
    }
}

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.B6_TEST_JWT_SECRET || "B6-only-temporary-jwt-secret-not-for-production";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
process.env.PREPARATION_CURRENT_CHECKIN_WEIGHT = "0.6";
process.env.PREPARATION_HISTORICAL_TURNOUT_WEIGHT = "0.4";
process.env.PREPARATION_SAFETY_BUFFER = "0.1";
process.env.PREPARATION_SERVING_SIZES_KG = JSON.stringify({ Rice: 0.2 });

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../src/models/User");
const Hostel = require("../src/models/Hostel");
const Meal = require("../src/models/Meal");
const CheckIn = require("../src/models/CheckIn");
const Feedback = require("../src/models/Feedback");
const KitchenRecord = require("../src/models/KitchenRecord");
const app = require("../src/app");

const models = [User, Hostel, Meal, CheckIn, Feedback, KitchenRecord];
const created = { User: [], Hostel: [], Meal: [], CheckIn: [], Feedback: [], KitchenRecord: [] };
const runTag = randomUUID().replaceAll("-", "").slice(0, 12);
const password = "B6-integration-test-password-only";
const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const historicalDate = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString().slice(0, 10);
const cutoffTime = new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString();
let server;
let baseUrl;
let admin;
let adminToken;
let staff;
let staffToken;
let studentA;
let studentAToken;
let studentB;
let studentBToken;
let hostelA;
let hostelB;
let targetMeal;
let historicalMeal;
let cancellationMeal;
let otherHostelMeal;
let historicalKitchenRecord;
let historicalFeedback;
let fixturesReady = false;
let mealFixturesReady = false;

function trackFixtureId(model, id) {
    assert.ok(id, `Successful ${model.modelName} fixture creation must return an ID`);
    created[model.modelName].push(id);
}

function remember(model, document) {
    assert.ok(document?._id, `Created ${model.modelName} fixture must have an ID`);
    trackFixtureId(model, document._id);
    return document;
}

function duplicateGroups(collection, groupId, collation) {
    return collection.aggregate([
        { $group: { _id: groupId, count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
        { $limit: 1 }
    ], collation ? { collation } : {}).toArray();
}

async function collectionExists(name) {
    return mongoose.connection.db.listCollections({ name }, { nameOnly: true }).hasNext();
}

async function assertNoPreexistingUniqueConflicts() {
    const checks = [
        [User, { email: "$email" }, { locale: "en", strength: 2 }],
        [Hostel, { name: "$name" }, { locale: "en", strength: 2 }],
        [Meal, { hostelId: "$hostelId", date: "$date", mealType: "$mealType" }],
        [CheckIn, { userId: "$userId", mealId: "$mealId" }],
        [Feedback, { userId: "$userId", mealId: "$mealId" }],
        [KitchenRecord, { mealId: "$mealId" }]
    ];
    for (const [Model, groupId, collation] of checks) {
        if (!(await collectionExists(Model.collection.name))) continue;
        const conflicts = await duplicateGroups(Model.collection, groupId, collation);
        if (conflicts.length) throw new Error(`B6 test database has preexisting duplicate data for ${Model.modelName}; no data was changed.`);
    }
}

function comparableKeys(left, right) {
    return JSON.stringify(Object.entries(left)) === JSON.stringify(Object.entries(right));
}

function declaredCollationMatches(actual, expected) {
    if (!expected) return actual == null;
    if (!actual) return false;
    return Object.entries(expected).every(([property, value]) => {
        try {
            assert.deepEqual(actual[property], value);
            return true;
        } catch (_error) {
            return false;
        }
    });
}

async function assertNoConflictingIndexes(Model) {
    if (!(await collectionExists(Model.collection.name))) return;
    const existing = await Model.collection.listIndexes().toArray();
    for (const [keys, options] of Model.schema.indexes()) {
        const sameKey = existing.find((index) => comparableKeys(index.key, keys));
        if (!sameKey) continue;
        const collationMatches = declaredCollationMatches(sameKey.collation, options.collation);
        if (Boolean(sameKey.unique) !== Boolean(options.unique) || !collationMatches) {
            throw new Error(`B6 test database has a conflicting ${Model.modelName} index; inspect and migrate it manually. No index was dropped.`);
        }
    }
}

async function verifyDeclaredIndexes() {
    for (const Model of models) {
        const existing = await Model.collection.listIndexes().toArray();
        for (const [keys, options] of Model.schema.indexes()) {
            const found = existing.find((index) => comparableKeys(index.key, keys));
            assert.ok(found, `${Model.modelName} index ${JSON.stringify(keys)} is missing`);
            if (options.unique) assert.equal(found.unique, true, `${Model.modelName} index ${JSON.stringify(keys)} must be unique`);
            if (options.collation) {
                assert.ok(found.collation, `${Model.modelName} index ${JSON.stringify(keys)} must declare collation`);
                for (const [property, value] of Object.entries(options.collation)) {
                    assert.deepEqual(found.collation[property], value, `${Model.modelName} index ${JSON.stringify(keys)} collation ${property} must match`);
                }
            }
        }
    }
}

async function api(route, { method = "GET", token, body, fixture } = {}) {
    const response = await fetch(`${baseUrl}${route}`, {
        method,
        headers: {
            ...(token ? { authorization: `Bearer ${token}` } : {}),
            ...(body ? { "content-type": "application/json" } : {})
        },
        body: body ? JSON.stringify(body) : undefined
    });
    const json = await response.json();
    if (fixture && response.status >= 200 && response.status < 300) {
        trackFixtureId(fixture.model, fixture.id(json));
    }
    return { status: response.status, json };
}

function skipIfFixturesNotReady(t, includeMealFixtures = false) {
    if (fixturesReady && (!includeMealFixtures || mealFixturesReady)) return false;
    const phase = includeMealFixtures ? "shared and meal fixture setup" : "shared fixture setup";
    t.skip(`Skipped because B6 ${phase} failed; see the setup test failure.`);
    return true;
}

async function createMeal(hostelId, date, mealType, status) {
    const response = await api("/api/meals", {
        method: "POST", token: adminToken,
        body: { hostelId, date, mealType, status, dishes: ["Rice"], cutoffTime },
        fixture: { model: Meal, id: (json) => json.data?.meal?._id }
    });
    assert.equal(response.status, 201, JSON.stringify(response.json));
    return response.json.data.meal;
}

before(async () => {
    await mongoose.connect(uri, { dbName: TEST_DB_NAME, autoIndex: false, serverSelectionTimeoutMS: 10000 });
    assert.equal(mongoose.connection.db.databaseName, TEST_DB_NAME, "B6 tests must connect to the dedicated database");
    for (const Model of models) assert.equal(Model.db, mongoose.connection, `${Model.modelName} must use the B6 test connection`);
    await assertNoPreexistingUniqueConflicts();
    for (const Model of models) await assertNoConflictingIndexes(Model);
    for (const Model of models) await Model.createIndexes();
    await verifyDeclaredIndexes();

    const adminHash = await bcrypt.hash(password, 4);
    admin = remember(User, await User.create({ name: `B6 Admin ${runTag}`, email: `b6-admin-${runTag}@example.test`, password: adminHash, role: "ADMIN", hostelId: null }));
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const login = await api("/api/auth/login", { method: "POST", body: { email: admin.email, password } });
    assert.equal(login.status, 200);
    adminToken = login.json.data.token;
});

after(async () => {
    const cleanupErrors = [];
    try {
        if (server) {
            try { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
            catch (error) { cleanupErrors.push(error); }
        }
        for (const Model of [CheckIn, Feedback, KitchenRecord, Meal, User, Hostel]) {
            const ids = created[Model.modelName];
            if (!ids.length) continue;
            try { await Model.deleteMany({ _id: { $in: ids } }); }
            catch (error) { cleanupErrors.push(error); }
        }
    } catch (error) {
        cleanupErrors.push(error);
    } finally {
        try { await mongoose.disconnect(); }
        catch (error) { cleanupErrors.push(error); }
    }
    if (cleanupErrors.length) throw new AggregateError(cleanupErrors, "B6 fixture cleanup or disconnect failed");
});

test("live MongoDB contains the declared unique and query indexes", async () => {
    const indexCatalog = {};
    for (const Model of models) indexCatalog[Model.modelName] = (await Model.collection.listIndexes().toArray()).map((index) => index.name);
    assert.ok(indexCatalog.User.includes("email_1"));
    assert.ok(indexCatalog.Hostel.includes("name_1"));
    assert.ok(indexCatalog.Meal.includes("hostelId_1_date_1_mealType_1"));
    assert.ok(indexCatalog.CheckIn.includes("userId_1_mealId_1"));
    assert.ok(indexCatalog.Feedback.includes("userId_1_mealId_1"));
    assert.ok(indexCatalog.KitchenRecord.includes("mealId_1"));
    assert.ok(indexCatalog.CheckIn.includes("mealId_1_status_1"));
    assert.ok(indexCatalog.KitchenRecord.includes("hostelId_1_createdAt_-1__id_-1"));
});

test("live API persists hostel CRUD, case-insensitive uniqueness, and student registration/login", async () => {
    const createdHostel = await api("/api/hostels", {
        method: "POST", token: adminToken, body: { name: `B6 North ${runTag}`, location: "Integration campus" },
        fixture: { model: Hostel, id: (json) => json.data?.hostel?._id }
    });
    assert.equal(createdHostel.status, 201);
    hostelA = await Hostel.findById(createdHostel.json.data.hostel._id);
    assert.ok(hostelA);
    const duplicate = await api("/api/hostels", { method: "POST", token: adminToken, body: { name: `b6 north ${runTag}`, location: "Duplicate" } });
    assert.equal(duplicate.status, 409);

    const secondHostelResponse = await api("/api/hostels", {
        method: "POST", token: adminToken, body: { name: `B6 South ${runTag}`, location: "Integration campus" },
        fixture: { model: Hostel, id: (json) => json.data?.hostel?._id }
    });
    assert.equal(secondHostelResponse.status, 201);
    hostelB = await Hostel.findById(secondHostelResponse.json.data.hostel._id);
    assert.ok(hostelB, "Hostel creation response ID must resolve on the connected B6 database");

    const update = await api(`/api/hostels/${hostelA._id}`, { method: "PATCH", token: adminToken, body: { location: "Updated integration campus" } });
    assert.equal(update.status, 200);
    assert.equal((await Hostel.findById(hostelA._id)).location, "Updated integration campus");
    const list = await api(`/api/hostels?includeInactive=true&limit=100`, { token: adminToken });
    assert.ok(list.json.data.hostels.some((item) => item._id === String(hostelA._id)));

    const registered = await api("/api/auth/register", {
        method: "POST", body: { name: `B6 Student A ${runTag}`, email: `b6-student-a-${runTag}@example.test`, password, hostelId: String(hostelA._id) },
        fixture: { model: User, id: (json) => json.data?.user?._id ?? json.data?.user?.id }
    });
    assert.equal(registered.status, 201);
    const registeredStudentAId = registered.json.data.user._id ?? registered.json.data.user.id;
    assert.ok(registeredStudentAId, "Registration response must include the created student's ID");
    studentA = await User.findById(registeredStudentAId);
    assert.ok(studentA, "Student registration must persist on the connected B6 database");
    assert.equal(studentA.email, `b6-student-a-${runTag}@example.test`);
    studentAToken = registered.json.data.token;
    const registeredB = await api("/api/auth/register", {
        method: "POST", body: { name: `B6 Student B ${runTag}`, email: `b6-student-b-${runTag}@example.test`, password, hostelId: String(hostelA._id) },
        fixture: { model: User, id: (json) => json.data?.user?._id ?? json.data?.user?.id }
    });
    assert.equal(registeredB.status, 201);
    const registeredStudentBId = registeredB.json.data.user._id ?? registeredB.json.data.user.id;
    assert.ok(registeredStudentBId, "Registration response must include the created student's ID");
    studentB = await User.findById(registeredStudentBId);
    assert.ok(studentB, "Second student registration must persist on the connected B6 database");
    studentBToken = registeredB.json.data.token;
    const studentLogin = await api("/api/auth/login", { method: "POST", body: { email: studentA.email, password } });
    assert.equal(studentLogin.status, 200);
    assert.equal(studentLogin.json.data.user._id ?? studentLogin.json.data.user.id, String(studentA._id));

    const staffHash = await bcrypt.hash(password, 4);
    staff = remember(User, await User.create({ name: `B6 Kitchen ${runTag}`, email: `b6-kitchen-${runTag}@example.test`, password: staffHash, role: "KITCHEN_STAFF", hostelId: hostelA._id }));
    const staffLogin = await api("/api/auth/login", { method: "POST", body: { email: staff.email, password } });
    assert.equal(staffLogin.status, 200);
    staffToken = staffLogin.json.data.token;
    fixturesReady = true;
});

test("live meal/check-in/feedback/kitchen persistence and duplicate constraints work", async (t) => {
    if (skipIfFixturesNotReady(t)) return;
    historicalMeal = await createMeal(String(hostelA._id), historicalDate, "LUNCH", "CLOSED");
    targetMeal = await createMeal(String(hostelA._id), futureDate, "LUNCH", "OPEN");
    cancellationMeal = await createMeal(String(hostelA._id), futureDate, "BREAKFAST", "OPEN");
    otherHostelMeal = await createMeal(String(hostelB._id), futureDate, "LUNCH", "OPEN");

    const duplicateMeal = await api("/api/meals", { method: "POST", token: adminToken, body: { hostelId: String(hostelA._id), date: futureDate, mealType: "LUNCH", status: "OPEN", dishes: ["Rice"], cutoffTime } });
    assert.equal(duplicateMeal.status, 409);
    const mealUpdate = await api(`/api/meals/${targetMeal._id}`, { method: "PATCH", token: staffToken, body: { dishes: ["Rice", "Dal"] } });
    assert.equal(mealUpdate.status, 200);
    assert.deepEqual((await Meal.findById(targetMeal._id)).dishes, ["Rice", "Dal"]);
    assert.equal((await api(`/api/meals/${otherHostelMeal._id}`, { token: staffToken })).status, 404);
    assert.equal((await api(`/api/meals/${otherHostelMeal._id}`, { token: adminToken })).status, 200);

    const eat = await api("/api/checkins", { method: "POST", token: studentAToken, body: { mealId: targetMeal._id, status: "EAT" }, fixture: { model: CheckIn, id: (json) => json.data?.checkIn?._id } });
    const skip = await api("/api/checkins", { method: "POST", token: studentBToken, body: { mealId: targetMeal._id, status: "SKIP" }, fixture: { model: CheckIn, id: (json) => json.data?.checkIn?._id } });
    assert.equal(eat.status, 201);
    assert.equal(skip.status, 201);
    assert.equal((await api("/api/checkins", { method: "POST", token: studentAToken, body: { mealId: targetMeal._id, status: "SKIP" } })).status, 409);
    const checkinPage = await api("/api/checkins/my?page=1&limit=1", { token: studentAToken });
    assert.equal(checkinPage.json.data.checkIns.length, 1);
    assert.equal(checkinPage.json.data.pagination.totalItems, 1);

    const feedback = await api("/api/feedback", { method: "POST", token: studentAToken, body: { mealId: historicalMeal._id, overallRating: 5, comment: `B6 feedback ${runTag}`, dishRatings: [{ dishName: "Rice", rating: 4 }] }, fixture: { model: Feedback, id: (json) => json.data?.feedback?._id } });
    assert.equal(feedback.status, 201);
    historicalFeedback = await Feedback.findById(feedback.json.data.feedback._id);
    assert.ok(historicalFeedback, "Feedback fixture must persist on the connected B6 database");
    const feedbackUpdate = await api(`/api/feedback/${historicalFeedback._id}`, { method: "PATCH", token: studentAToken, body: { overallRating: 4 } });
    assert.equal(feedbackUpdate.status, 200);
    assert.equal((await Feedback.findById(historicalFeedback._id)).overallRating, 4);
    assert.equal((await api("/api/feedback", { method: "POST", token: studentAToken, body: { mealId: historicalMeal._id, overallRating: 5, comment: "duplicate" } })).status, 409);
    const anonymousPage = await api(`/api/feedback/meal/${historicalMeal._id}?page=1&limit=1`, { token: staffToken });
    assert.equal(anonymousPage.json.data.count, 1);
    assert.equal(anonymousPage.json.data.feedback.length, 1);
    assert.equal("userId" in anonymousPage.json.data.feedback[0], false);
    assert.equal(anonymousPage.json.data.pagination.totalItems, 1);

    const record = await api("/api/kitchen/records", { method: "POST", token: staffToken, body: { mealId: historicalMeal._id, preparedQuantityKg: 10, leftoverQuantityKg: 2, actualAttendance: 7, dishes: [{ dishName: "Rice", preparedQuantityKg: 10, leftoverQuantityKg: 2 }] }, fixture: { model: KitchenRecord, id: (json) => json.data?.record?._id } });
    assert.equal(record.status, 201);
    historicalKitchenRecord = await KitchenRecord.findById(record.json.data.record._id);
    assert.ok(historicalKitchenRecord, "Kitchen record fixture must persist on the connected B6 database");
    assert.equal(historicalKitchenRecord.actualAttendance, 7);
    const corrected = await api(`/api/kitchen/records/${historicalKitchenRecord._id}`, { method: "PATCH", token: staffToken, body: { actualAttendance: 8 } });
    assert.equal(corrected.status, 200);
    assert.equal((await KitchenRecord.findById(historicalKitchenRecord._id)).actualAttendance, 8);
    assert.equal((await api("/api/kitchen/records", { method: "POST", token: staffToken, body: { mealId: historicalMeal._id, preparedQuantityKg: 10, leftoverQuantityKg: 2 } })).status, 409);
    assert.equal((await api(`/api/kitchen/records?hostelId=${hostelB._id}`, { token: staffToken })).status, 403);
    assert.equal((await api("/api/kitchen/records", { token: studentAToken })).status, 403);
    const kitchenPage = await api("/api/kitchen/records?page=1&limit=1", { token: staffToken });
    assert.equal(kitchenPage.json.data.records.length, 1);
    assert.equal(kitchenPage.json.data.pagination.totalItems, 1);
    mealFixturesReady = true;
});

test("preparation recommendations read persisted meal, check-in and kitchen history", async (t) => {
    if (skipIfFixturesNotReady(t, true)) return;
    const result = await api(`/api/preparation/recommendations/${targetMeal._id}`, { token: staffToken });
    assert.equal(result.status, 200);
    assert.equal(result.json.data.recommendations.currentEatCount, 1);
    assert.equal(result.json.data.recommendations.historicalMealCount, 1);
    assert.equal(result.json.data.recommendations.expectedAttendance, 16.6);
    assert.equal(result.json.data.recommendations.dishes[0].recommendedQuantityKg, 3.652);
});

test("live MongoDB analytics pipelines preserve planned, estimated and recorded attendance semantics", async (t) => {
    if (skipIfFixturesNotReady(t, true)) return;
    const range = `from=${historicalDate}&to=${futureDate}`;
    const participation = await api(`/api/analytics/participation?${range}&hostelId=${hostelA._id}`, { token: adminToken });
    assert.equal(participation.status, 200);
    assert.equal(participation.json.data.participation.plannedEatResponses, 1);
    assert.equal(participation.json.data.participation.plannedSkipResponses, 1);
    assert.equal(JSON.stringify(participation.json.data).includes("actualAttendance"), false);

    const mealAnalytics = await api(`/api/analytics/meals?${range}&hostelId=${hostelA._id}`, { token: adminToken });
    const historical = mealAnalytics.json.data.meals.find((item) => item.mealId === String(historicalMeal._id));
    const target = mealAnalytics.json.data.meals.find((item) => item.mealId === String(targetMeal._id));
    assert.equal(historical.actualAttendance, 8);
    assert.equal(historical.preparedQuantityKg, 10);
    assert.equal(historical.servedQuantityKg, 8);
    assert.equal(target.actualAttendance, null);
    assert.equal(target.estimatedAttendance, null);
    const unsupportedPagination = await api(`/api/analytics/meals?${range}&hostelId=${hostelA._id}&page=1&limit=1`, { token: adminToken });
    assert.equal(unsupportedPagination.status, 400);
    assert.equal(unsupportedPagination.json.error.code, "VALIDATION_ERROR");

    const hostelComparison = await api(`/api/analytics/hostels?${range}`, { token: adminToken });
    const comparison = hostelComparison.json.data.hostels.find((item) => item.hostelId === String(hostelA._id));
    assert.equal(comparison.plannedEatResponses, 1);
    assert.equal(comparison.plannedSkipResponses, 1);
    assert.equal(comparison.recordedActualAttendanceCount, 1);
    assert.equal(comparison.recordedActualAttendanceTotal, 8);
    assert.ok(hostelComparison.json.data.hostels.some((item) => item.hostelId === String(hostelB._id)));

    const kitchenAnalytics = await api(`/api/analytics/kitchen?${range}&hostelId=${hostelA._id}`, { token: adminToken });
    assert.equal(kitchenAnalytics.json.data.kitchen.preparedQuantityKg, 10);
    assert.equal(kitchenAnalytics.json.data.kitchen.servedQuantityKg, 8);
    assert.equal(kitchenAnalytics.json.data.kitchen.leftoverQuantityKg, 2);
    assert.match(kitchenAnalytics.json.data.kitchen.estimatedWasteSemantics, /does not confirm food was discarded/i);
});

test("cancellation preserves related data and inactive-hostel access remains read-only", async (t) => {
    if (skipIfFixturesNotReady(t, true)) return;
    const cancellationCheckin = await api("/api/checkins", { method: "POST", token: studentAToken, body: { mealId: cancellationMeal._id, status: "EAT" }, fixture: { model: CheckIn, id: (json) => json.data?.checkIn?._id } });
    assert.equal(cancellationCheckin.status, 201);
    const cancellationRecord = await api("/api/kitchen/records", { method: "POST", token: staffToken, body: { mealId: cancellationMeal._id, preparedQuantityKg: 2, leftoverQuantityKg: 0.5 }, fixture: { model: KitchenRecord, id: (json) => json.data?.record?._id } });
    assert.equal(cancellationRecord.status, 201);

    const cancelled = await api(`/api/meals/${cancellationMeal._id}`, { method: "DELETE", token: adminToken });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.json.data.meal.status, "CANCELLED");
    assert.ok(await CheckIn.findById(cancellationCheckin.json.data.checkIn._id));
    assert.ok(await KitchenRecord.findById(cancellationRecord.json.data.record._id));
    const closedCancel = await api(`/api/meals/${historicalMeal._id}`, { method: "DELETE", token: adminToken });
    assert.equal(closedCancel.status, 409);
    assert.ok(await Feedback.findById(historicalFeedback._id));
    assert.ok(await Meal.findById(historicalMeal._id));

    const deactivated = await api(`/api/hostels/${hostelA._id}/status`, { method: "PATCH", token: adminToken, body: { status: "INACTIVE" } });
    assert.equal(deactivated.status, 200);
    assert.equal((await Hostel.findById(hostelA._id)).status, "INACTIVE");
    const adminInactiveList = await api("/api/hostels?includeInactive=true", { token: adminToken });
    assert.ok(adminInactiveList.json.data.hostels.some((item) => item._id === String(hostelA._id) && item.status === "INACTIVE"));
    const publicList = await api("/api/hostels");
    assert.equal(publicList.json.data.hostels.some((item) => item._id === String(hostelA._id)), false);
    assert.equal((await api("/api/meals", { method: "POST", token: adminToken, body: { hostelId: String(hostelA._id), date: futureDate, mealType: "DINNER", status: "OPEN", dishes: ["Rice"], cutoffTime } })).status, 400);
    assert.equal((await api("/api/kitchen/records", { method: "POST", token: staffToken, body: { mealId: targetMeal._id, preparedQuantityKg: 1, leftoverQuantityKg: 0 } })).status, 409);
    assert.equal((await api(`/api/meals/${historicalMeal._id}`, { token: staffToken })).status, 200);
    assert.equal((await api(`/api/kitchen/records/${historicalKitchenRecord._id}`, { token: staffToken })).status, 200);
    assert.equal((await api(`/api/feedback/meal/${historicalMeal._id}`, { token: staffToken })).status, 200);
    assert.equal((await api("/api/analytics/hostels?from=" + historicalDate + "&to=" + futureDate, { token: studentAToken })).status, 403);
});
