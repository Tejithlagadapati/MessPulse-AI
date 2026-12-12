const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret-long-enough-for-meal-tests";
const Meal = require("../src/models/Meal");
const Hostel = require("../src/models/Hostel");
const mealService = require("../src/services/meal.service");
const app = require("../src/app");

const hostelA = "64b000000000000000000001";
const hostelB = "64b000000000000000000002";
const meals = new Map();
const hostels = new Map([[hostelA, { _id: hostelA, status: "ACTIVE" }], [hostelB, { _id: hostelB, status: "ACTIVE" }]]);
let server;
let base;

function token(role, hostelId = null) {
    return jwt.sign({ role, hostelId }, process.env.JWT_SECRET, { subject: `${role.toLowerCase()}-id`, expiresIn: "1h" });
}

before(async () => {
    Hostel.findOne = async ({ _id, status }) => hostels.get(String(_id))?.status === status ? hostels.get(String(_id)) : null;
    Meal.create = async (data) => {
        const duplicate = [...meals.values()].find((item) => item.hostelId === String(data.hostelId) && item.date === data.date && item.mealType === data.mealType);
        if (duplicate) {
            const error = new Error("duplicate meal");
            error.code = 11000;
            error.keyPattern = { hostelId: 1, date: 1, mealType: 1 };
            throw error;
        }
        const meal = { ...data, dishes: data.dishes.map((dish) => dish.trim()), _id: `${String(meals.size + 1).padStart(24, "0")}`, hostelId: String(data.hostelId), cutoffTime: new Date(data.cutoffTime), status: data.status || "SCHEDULED", save: async function save() { return this; } };
        meals.set(meal._id, meal);
        return meal;
    };
    const queryMeals = (query) => [...meals.values()].filter((meal) => Object.entries(query).every(([key, value]) => {
            if (key === "date" && value && typeof value === "object") {
                return (!value.$gte || meal.date >= value.$gte) && (!value.$lte || meal.date <= value.$lte);
            }
            return String(meal[key]) === String(value);
        }));
    Meal.countDocuments = async (query) => queryMeals(query).length;
    Meal.find = (query) => {
        const items = queryMeals(query); let skip = 0; let limit = Infinity;
        return {
            sort() { return this; }, skip(value) { skip = value; return this; },
            limit(value) { limit = value; return Promise.resolve(items.slice(skip, skip + limit)); }
        };
    };
    Meal.findOne = async (query) => [...meals.values()].find((meal) => Object.entries(query).every(([key, value]) => String(meal[key]) === String(value))) || null;
    Meal.findOneAndUpdate = async ({ _id }, { $set }) => {
        const meal = meals.get(String(_id));
        Object.assign(meal, $set);
        return meal;
    };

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

const mealInput = (overrides = {}) => ({
    date: "2026-12-11",
    mealType: "LUNCH",
    hostelId: hostelA,
    dishes: [" Dal ", "Rice"],
    cutoffTime: "2026-12-11T06:30:00+05:30",
    ...overrides
});

test("admin and assigned kitchen staff can create; student cannot", async () => {
    const admin = await request("/api/meals", { method: "POST", auth: token("ADMIN"), body: mealInput() });
    assert.equal(admin.status, 201);
    assert.equal(admin.json.data.meal.date, "2026-12-11");
    assert.equal(admin.json.data.meal.dishes[0], "Dal");
    assert.equal(new Date(admin.json.data.meal.cutoffTime).toISOString(), "2026-12-11T01:00:00.000Z");

    const staffMeal = await request("/api/meals", { method: "POST", auth: token("KITCHEN_STAFF", hostelB), body: mealInput({ hostelId: hostelB, mealType: "DINNER" }) });
    assert.equal(staffMeal.status, 201);
    assert.equal(staffMeal.json.data.meal.hostelId, hostelB);
    const student = await request("/api/meals", { method: "POST", auth: token("STUDENT", hostelA), body: mealInput({ mealType: "DINNER" }) });
    assert.equal(student.status, 403);
});

test("kitchen staff cannot write to another hostel and students cannot query another hostel", async () => {
    const deniedCreate = await request("/api/meals", { method: "POST", auth: token("KITCHEN_STAFF", hostelA), body: mealInput({ hostelId: hostelB }) });
    assert.equal(deniedCreate.status, 403);
    const deniedList = await request(`/api/meals?hostelId=${hostelB}`, { auth: token("STUDENT", hostelA) });
    assert.equal(deniedList.status, 403);
    const ownList = await request("/api/meals", { auth: token("STUDENT", hostelA) });
    assert.equal(ownList.status, 200);
    assert.ok(ownList.json.data.meals.every((meal) => meal.hostelId === hostelA));
});

test("meal lists paginate with bounded metadata and validate pagination values", async () => {
    const first = await request("/api/meals?page=1&limit=1", { auth: token("ADMIN") });
    const second = await request("/api/meals?page=2&limit=1", { auth: token("ADMIN") });
    assert.equal(first.json.data.meals.length, 1);
    assert.equal(first.json.data.pagination.limit, 1);
    assert.equal(first.json.data.pagination.totalItems, meals.size);
    assert.equal(second.json.data.pagination.page, 2);
    assert.notEqual(first.json.data.meals[0]._id, second.json.data.meals[0]._id);
    assert.equal((await request("/api/meals?limit=101", { auth: token("ADMIN") })).status, 400);
    assert.equal((await request("/api/meals?page=0", { auth: token("ADMIN") })).status, 400);
});

test("admin can read across hostels; staff update and delete remain scoped", async () => {
    const item = [...meals.values()].find((meal) => meal.hostelId === hostelB);
    assert.equal((await request(`/api/meals/${item._id}`, { auth: token("ADMIN") })).status, 200);
    assert.equal((await request(`/api/meals/${item._id}`, { method: "PATCH", auth: token("KITCHEN_STAFF", hostelA), body: { dishes: ["Soup"] } })).status, 404);
    assert.equal((await request(`/api/meals/${item._id}`, { method: "DELETE", auth: token("KITCHEN_STAFF", hostelA) })).status, 404);
    assert.equal((await request(`/api/meals/${item._id}`, { method: "PATCH", auth: token("KITCHEN_STAFF", hostelB), body: { dishes: ["Soup"] } })).status, 200);
    assert.equal((await request(`/api/meals/${item._id}`, { method: "DELETE", auth: token("KITCHEN_STAFF", hostelB) })).status, 200);
    assert.equal(meals.get(item._id).status, "CANCELLED");
    assert.equal((await request(`/api/meals/${item._id}`, { auth: token("KITCHEN_STAFF", hostelB) })).status, 200);
});

test("meal date and type duplicate is reported as a meal conflict", async () => {
    const result = await request("/api/meals", { method: "POST", auth: token("ADMIN"), body: mealInput() });
    assert.equal(result.status, 409);
    assert.equal(result.json.error.code, "DUPLICATE_MEAL");
    const nextHostel = await request("/api/meals", { method: "POST", auth: token("ADMIN"), body: mealInput({ hostelId: hostelB }) });
    assert.equal(nextHostel.status, 201);
    const nextType = await request("/api/meals", { method: "POST", auth: token("ADMIN"), body: mealInput({ mealType: "BREAKFAST" }) });
    assert.equal(nextType.status, 201);
});

test("date and cutoff validation reject invalid values", async () => {
    const invalidDay = await request("/api/meals", { method: "POST", auth: token("ADMIN"), body: mealInput({ date: "2026-02-30" }) });
    assert.equal(invalidDay.status, 400);
    const noOffset = await request("/api/meals", { method: "POST", auth: token("ADMIN"), body: mealInput({ date: "2026-12-12", cutoffTime: "2026-12-11T06:30:00" }) });
    assert.equal(noOffset.status, 400);
});

test("status transitions reject invalid and terminal transitions", async () => {
    const item = [...meals.values()].find((meal) => meal.status === "SCHEDULED");
    assert.equal((await request(`/api/meals/${item._id}`, { method: "PATCH", auth: token("ADMIN"), body: { status: "CLOSED" } })).json.error.code, "INVALID_MEAL_TRANSITION");
    assert.equal((await request(`/api/meals/${item._id}`, { method: "PATCH", auth: token("ADMIN"), body: { status: "OPEN" } })).status, 200);
    assert.equal((await request(`/api/meals/${item._id}`, { method: "PATCH", auth: token("ADMIN"), body: { status: "CLOSED" } })).status, 200);
    assert.equal((await request(`/api/meals/${item._id}`, { method: "PATCH", auth: token("ADMIN"), body: { status: "CANCELLED" } })).json.error.code, "INVALID_MEAL_TRANSITION");
    assert.equal((await request(`/api/meals/${item._id}`, { method: "DELETE", auth: token("ADMIN") })).json.error.code, "MEAL_NOT_CANCELLABLE");
});

test("cutoff boundary is closed at and after cutoff", () => {
    const cutoff = "2026-12-11T01:00:00.000Z";
    assert.equal(mealService.assertCheckInOpen(cutoff, "2026-12-11T00:59:59.999Z"), true);
    assert.equal(mealService.assertCheckInOpen(cutoff, "2026-12-11T01:00:00.000Z"), false);
    assert.equal(mealService.assertCheckInOpen(cutoff, "2026-12-11T01:00:00.001Z"), false);
});
