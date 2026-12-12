const mongoose = require("mongoose");
const Meal = require("../models/Meal");
const Hostel = require("../models/Hostel");
const ApiError = require("../utils/ApiError");
const { getPageParams, getPagination } = require("../utils/pagination");

const MANAGERS = ["ADMIN", "KITCHEN_STAFF"];
const TRANSITIONS = {
    SCHEDULED: ["OPEN", "CANCELLED"],
    OPEN: ["CLOSED", "CANCELLED"],
    CLOSED: [],
    CANCELLED: []
};

function isValidId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

function getScopedHostelId(auth, requestedId) {
    if (auth.role === "ADMIN") return requestedId || null;
    if (!auth.hostelId) throw new ApiError(403, "Your account is not assigned to a hostel", "HOSTEL_REQUIRED");
    if (requestedId && String(requestedId) !== String(auth.hostelId)) {
        throw new ApiError(403, "You are not authorized to access this hostel", "FORBIDDEN");
    }
    return String(auth.hostelId);
}

async function requireActiveHostel(hostelId) {
    if (!hostelId || !isValidId(hostelId)) throw new ApiError(400, "A valid hostelId is required", "INVALID_HOSTEL");
    const hostel = await Hostel.findOne({ _id: hostelId, status: "ACTIVE" });
    if (!hostel) throw new ApiError(400, "Hostel does not exist or is inactive", "INVALID_HOSTEL");
    return hostel;
}

function assertManager(auth) {
    if (!MANAGERS.includes(auth.role)) throw new ApiError(403, "You are not authorized to manage meals", "FORBIDDEN");
}

function assertCheckInOpen(cutoffTime, now = new Date()) {
    return new Date(now).getTime() < new Date(cutoffTime).getTime();
}

async function findAccessibleMeal(id, auth) {
    if (!isValidId(id)) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    const query = { _id: id };
    if (auth.role !== "ADMIN") {
        const hostelId = getScopedHostelId(auth);
        query.hostelId = hostelId;
    }
    const meal = await Meal.findOne(query);
    if (!meal) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    return meal;
}

async function listMeals(filters, auth) {
    const query = {};
    if (auth.role === "ADMIN") {
        if (filters.hostelId) query.hostelId = filters.hostelId;
    } else {
        query.hostelId = getScopedHostelId(auth, filters.hostelId);
    }
    if (filters.date) query.date = filters.date;
    else if (filters.from || filters.to) {
        query.date = {};
        if (filters.from) query.date.$gte = filters.from;
        if (filters.to) query.date.$lte = filters.to;
    }
    const { page, limit, skip } = getPageParams(filters);
    const [totalItems, items] = await Promise.all([
        Meal.countDocuments(query),
        Meal.find(query).sort({ date: 1, mealType: 1, _id: 1 }).skip(skip).limit(limit)
    ]);
    return { items, pagination: getPagination(page, limit, totalItems) };
}

async function getMeal(id, auth) {
    return findAccessibleMeal(id, auth);
}

async function createMeal(input, auth) {
    assertManager(auth);
    const hostelId = auth.role === "KITCHEN_STAFF" ? getScopedHostelId(auth, input.hostelId) : input.hostelId;
    const hostel = await requireActiveHostel(hostelId);
    return Meal.create({
        date: input.date,
        mealType: input.mealType,
        hostelId: hostel._id,
        dishes: input.dishes,
        cutoffTime: new Date(input.cutoffTime),
        status: input.status || "SCHEDULED"
    });
}

async function updateMeal(id, input, auth) {
    assertManager(auth);
    const meal = await findAccessibleMeal(id, auth);
    if (auth.role === "KITCHEN_STAFF" && String(meal.hostelId) !== String(auth.hostelId)) {
        throw new ApiError(403, "You are not authorized to manage this hostel's meals", "FORBIDDEN");
    }
    if (input.status !== "CANCELLED") {
        const activeHostel = await Hostel.findOne({ _id: meal.hostelId, status: "ACTIVE" });
        if (!activeHostel) throw new ApiError(409, "Meals cannot be changed for an inactive hostel", "HOSTEL_INACTIVE");
    }
    if (input.status && input.status !== meal.status && !TRANSITIONS[meal.status]?.includes(input.status)) {
        throw new ApiError(409, `Meal cannot transition from ${meal.status} to ${input.status}`, "INVALID_MEAL_TRANSITION");
    }
    const update = { ...input };
    if (input.cutoffTime) update.cutoffTime = new Date(input.cutoffTime);
    return Meal.findOneAndUpdate({ _id: meal._id }, { $set: update }, { new: true, runValidators: true });
}

async function deleteMeal(id, auth) {
    assertManager(auth);
    const meal = await findAccessibleMeal(id, auth);
    if (auth.role === "KITCHEN_STAFF" && String(meal.hostelId) !== String(auth.hostelId)) {
        throw new ApiError(403, "You are not authorized to manage this hostel's meals", "FORBIDDEN");
    }
    if (meal.status === "CLOSED") throw new ApiError(409, "Served meals cannot be cancelled", "MEAL_NOT_CANCELLABLE");
    if (meal.status === "CANCELLED") return meal;
    meal.status = "CANCELLED";
    return meal.save();
}

module.exports = { listMeals, getMeal, createMeal, updateMeal, deleteMeal, assertCheckInOpen };
