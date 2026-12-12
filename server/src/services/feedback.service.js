const mongoose = require("mongoose");
const Feedback = require("../models/Feedback");
const Meal = require("../models/Meal");
const ApiError = require("../utils/ApiError");
const { getPageParams, getPagination } = require("../utils/pagination");

function ensureStudent(auth) {
    if (auth.role !== "STUDENT") throw new ApiError(403, "Only students can manage feedback", "FORBIDDEN");
    if (!auth.hostelId) throw new ApiError(403, "Your account is not assigned to a hostel", "HOSTEL_REQUIRED");
}

async function getServedMeal(mealId, hostelId) {
    if (!mongoose.Types.ObjectId.isValid(mealId)) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    const meal = await Meal.findOne({ _id: mealId, hostelId });
    if (!meal) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    if (meal.status !== "CLOSED") throw new ApiError(409, "Feedback is available after the meal has been served", "MEAL_NOT_SERVED");
    return meal;
}

function validateDishRatings(input, meal) {
    const menu = new Set(meal.dishes.map((dish) => dish.toLowerCase()));
    if (input.dishRatings?.some(({ dishName }) => !menu.has(dishName.toLowerCase()))) {
        throw new ApiError(400, "Dish ratings must refer to dishes on this meal's menu", "INVALID_DISH_RATING");
    }
}

async function create(input, auth) {
    ensureStudent(auth);
    const meal = await getServedMeal(input.mealId, auth.hostelId);
    validateDishRatings(input, meal);
    return Feedback.create({ ...input, userId: auth.userId, mealId: meal._id, hostelId: meal.hostelId });
}

async function listMine(auth, filters = {}) {
    ensureStudent(auth);
    const query = { userId: auth.userId };
    const { page, limit, skip } = getPageParams(filters);
    const [totalItems, items] = await Promise.all([
        Feedback.countDocuments(query),
        Feedback.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit)
    ]);
    return { items, pagination: getPagination(page, limit, totalItems) };
}

async function getMealFeedback(mealId, auth, filters = {}) {
    if (!["ADMIN", "KITCHEN_STAFF"].includes(auth.role)) throw new ApiError(403, "You are not authorized to access meal feedback", "FORBIDDEN");
    if (!mongoose.Types.ObjectId.isValid(mealId)) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    const query = { _id: mealId };
    if (auth.role === "KITCHEN_STAFF") {
        if (!auth.hostelId) throw new ApiError(403, "Your account is not assigned to a hostel", "HOSTEL_REQUIRED");
        query.hostelId = auth.hostelId;
    }
    const meal = await Meal.findOne(query);
    if (!meal) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    const { page, limit, skip } = getPageParams(filters);
    const [aggregated] = await Feedback.aggregate([
        { $match: { mealId: meal._id, hostelId: meal.hostelId } },
        { $sort: { createdAt: -1, _id: -1 } },
        { $facet: {
            stats: [{ $group: { _id: null, count: { $sum: 1 }, total: { $sum: "$overallRating" } } }],
            dishes: [
                { $unwind: "$dishRatings" },
                { $group: { _id: "$dishRatings.dishName", total: { $sum: "$dishRatings.rating" }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ],
            feedback: [
                { $skip: skip }, { $limit: limit },
                { $project: { userId: 0, hostelId: 0, __v: 0 } }
            ]
        } }
    ]);
    const stats = aggregated?.stats?.[0];
    const count = stats?.count || 0;
    const anonymousFeedback = aggregated?.feedback || [];
    return {
        mealId: String(meal._id),
        count,
        overallAverage: count ? Number((stats.total / count).toFixed(2)) : null,
        dishAverages: (aggregated?.dishes || []).map((value) => ({ dishName: value._id, average: Number((value.total / value.count).toFixed(2)), count: value.count })),
        feedback: anonymousFeedback,
        pagination: getPagination(page, limit, count)
    };
}

async function update(id, input, auth) {
    ensureStudent(auth);
    if (!mongoose.Types.ObjectId.isValid(id)) throw new ApiError(404, "Feedback not found", "FEEDBACK_NOT_FOUND");
    const feedback = await Feedback.findOne({ _id: id, userId: auth.userId });
    if (!feedback) throw new ApiError(404, "Feedback not found", "FEEDBACK_NOT_FOUND");
    const meal = await getServedMeal(feedback.mealId, auth.hostelId);
    validateDishRatings(input, meal);
    Object.assign(feedback, input);
    return feedback.save();
}

module.exports = { create, listMine, getMealFeedback, update };
