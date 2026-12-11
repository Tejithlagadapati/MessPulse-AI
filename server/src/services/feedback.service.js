const mongoose = require("mongoose");
const Feedback = require("../models/Feedback");
const Meal = require("../models/Meal");
const ApiError = require("../utils/ApiError");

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

async function listMine(auth) {
    ensureStudent(auth);
    return Feedback.find({ userId: auth.userId }).sort({ createdAt: -1 });
}

async function getMealFeedback(mealId, auth) {
    if (!["ADMIN", "KITCHEN_STAFF"].includes(auth.role)) throw new ApiError(403, "You are not authorized to access meal feedback", "FORBIDDEN");
    if (!mongoose.Types.ObjectId.isValid(mealId)) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    const query = { _id: mealId };
    if (auth.role === "KITCHEN_STAFF") {
        if (!auth.hostelId) throw new ApiError(403, "Your account is not assigned to a hostel", "HOSTEL_REQUIRED");
        query.hostelId = auth.hostelId;
    }
    const meal = await Meal.findOne(query);
    if (!meal) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    const feedback = await Feedback.find({ mealId: meal._id }).sort({ createdAt: -1 });
    const dishTotals = new Map();
    for (const item of feedback) {
        for (const dish of item.dishRatings || []) {
            const current = dishTotals.get(dish.dishName) || { total: 0, count: 0 };
            current.total += dish.rating;
            current.count += 1;
            dishTotals.set(dish.dishName, current);
        }
    }
    const overallTotal = feedback.reduce((total, item) => total + item.overallRating, 0);
    const anonymousFeedback = feedback.map((item) => {
        const row = typeof item.toObject === "function" ? item.toObject() : { ...item };
        delete row.userId;
        delete row.hostelId;
        delete row.__v;
        delete row.save;
        return row;
    });
    return {
        mealId: String(meal._id),
        count: feedback.length,
        overallAverage: feedback.length ? Number((overallTotal / feedback.length).toFixed(2)) : null,
        dishAverages: [...dishTotals].map(([dishName, value]) => ({ dishName, average: Number((value.total / value.count).toFixed(2)), count: value.count })),
        feedback: anonymousFeedback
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
