const mongoose = require("mongoose");
const CheckIn = require("../models/CheckIn");
const Meal = require("../models/Meal");
const Hostel = require("../models/Hostel");
const ApiError = require("../utils/ApiError");
const { getPageParams, getPagination } = require("../utils/pagination");

function ensureStudent(auth) {
    if (auth.role !== "STUDENT") throw new ApiError(403, "Only students can manage check-ins", "FORBIDDEN");
    if (!auth.hostelId) throw new ApiError(403, "Your account is not assigned to a hostel", "HOSTEL_REQUIRED");
}

async function getEligibleMeal(mealId, hostelId) {
    if (!mongoose.Types.ObjectId.isValid(mealId)) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    const meal = await Meal.findOne({ _id: mealId, hostelId });
    if (!meal) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    const hostel = await Hostel.findOne({ _id: hostelId, status: "ACTIVE" });
    if (!hostel) throw new ApiError(409, "Check-ins are unavailable for an inactive hostel", "HOSTEL_INACTIVE");
    if (["CANCELLED", "CLOSED"].includes(meal.status)) throw new ApiError(409, "Check-in is unavailable for this meal", "MEAL_NOT_AVAILABLE");
    if (new Date() >= new Date(meal.cutoffTime)) throw new ApiError(409, "The meal check-in cutoff has passed", "CHECKIN_CUTOFF_PASSED");
    return meal;
}

async function create(input, auth) {
    ensureStudent(auth);
    const meal = await getEligibleMeal(input.mealId, auth.hostelId);
    return CheckIn.create({ userId: auth.userId, mealId: meal._id, hostelId: meal.hostelId, status: input.status });
}

async function listMine(auth, filters = {}) {
    ensureStudent(auth);
    const query = { userId: auth.userId };
    const { page, limit, skip } = getPageParams(filters);
    const [totalItems, items] = await Promise.all([
        CheckIn.countDocuments(query),
        CheckIn.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit)
    ]);
    return { items, pagination: getPagination(page, limit, totalItems) };
}

async function update(id, input, auth) {
    ensureStudent(auth);
    if (!mongoose.Types.ObjectId.isValid(id)) throw new ApiError(404, "Check-in not found", "CHECKIN_NOT_FOUND");
    const checkIn = await CheckIn.findOne({ _id: id, userId: auth.userId });
    if (!checkIn) throw new ApiError(404, "Check-in not found", "CHECKIN_NOT_FOUND");
    await getEligibleMeal(checkIn.mealId, auth.hostelId);
    checkIn.status = input.status;
    return checkIn.save();
}

module.exports = { create, listMine, update };
