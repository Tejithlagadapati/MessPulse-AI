const mongoose = require("mongoose");
const Meal = require("../models/Meal");
const CheckIn = require("../models/CheckIn");
const KitchenRecord = require("../models/KitchenRecord");
const ApiError = require("../utils/ApiError");
const { getPreparationConfig } = require("./preparation.config");

const HISTORY_LIMIT = 30;

function assertManager(auth) {
    if (!["ADMIN", "KITCHEN_STAFF"].includes(auth.role)) throw new ApiError(403, "You are not authorized to view preparation recommendations", "FORBIDDEN");
    if (auth.role === "KITCHEN_STAFF" && !auth.hostelId) throw new ApiError(403, "Your account is not assigned to a hostel", "HOSTEL_REQUIRED");
}

function getServingSize(dishName, servingSizesKg) {
    const key = Object.keys(servingSizesKg).find((name) => name.toLowerCase() === dishName.toLowerCase());
    return key ? servingSizesKg[key] : null;
}

function estimateActualAttendance(meal, record, servingSizesKg) {
    if (!record) return null;
    const served = (dish) => dish.preparedQuantityKg - dish.leftoverQuantityKg;
    if (record.dishes?.length) {
        const measurableDishes = record.dishes.filter((dish) => getServingSize(dish.dishName, servingSizesKg) !== null);
        const servingMass = measurableDishes.reduce((sum, dish) => sum + getServingSize(dish.dishName, servingSizesKg), 0);
        const servedMass = measurableDishes.reduce((sum, dish) => sum + served(dish), 0);
        return servingMass > 0 ? servedMass / servingMass : null;
    }
    const servingMass = (meal.dishes || []).reduce((sum, dish) => sum + (getServingSize(dish, servingSizesKg) || 0), 0);
    const servedMass = record.preparedQuantityKg - record.leftoverQuantityKg;
    return servingMass > 0 ? servedMass / servingMass : null;
}

function roundTo(value, places = 2) {
    const factor = 10 ** places;
    return Math.round((value + Number.EPSILON) * factor) / factor;
}

function roundUpToThousandth(value) {
    return Math.ceil(value * 1000 - 1e-10) / 1000;
}

async function getRecommendations(mealId, auth) {
    assertManager(auth);
    if (!mongoose.Types.ObjectId.isValid(mealId)) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    const mealQuery = { _id: mealId };
    if (auth.role === "KITCHEN_STAFF") mealQuery.hostelId = auth.hostelId;
    const meal = await Meal.findOne(mealQuery);
    if (!meal) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");

    const config = getPreparationConfig();
    const currentEatCount = await CheckIn.countDocuments({ mealId: meal._id, status: "EAT" });
    const historyQuery = Meal.find({
        hostelId: meal.hostelId,
        mealType: meal.mealType,
        status: "CLOSED",
        date: { $lt: meal.date }
    }).sort({ date: -1 }).limit(HISTORY_LIMIT);
    const historicalMeals = await historyQuery;
    const historicalIds = historicalMeals.map((historicalMeal) => historicalMeal._id);

    let historicalTurnout = null;
    let historicalSourceCounts = { actualAttendance: 0, eatCheckIns: 0 };
    if (historicalMeals.length) {
        const [historicalCheckIns, kitchenRecords] = await Promise.all([
            CheckIn.find({ mealId: { $in: historicalIds }, status: "EAT" }),
            KitchenRecord.find({ mealId: { $in: historicalIds } })
        ]);
        const eatCounts = new Map();
        for (const checkIn of historicalCheckIns) {
            const id = String(checkIn.mealId);
            eatCounts.set(id, (eatCounts.get(id) || 0) + 1);
        }
        const recordByMeal = new Map(kitchenRecords.map((record) => [String(record.mealId), record]));
        const turnouts = historicalMeals.map((historicalMeal) => {
            const id = String(historicalMeal._id);
            const actualAttendance = estimateActualAttendance(historicalMeal, recordByMeal.get(id), config.servingSizesKg);
            if (actualAttendance !== null) {
                historicalSourceCounts.actualAttendance += 1;
                return actualAttendance;
            }
            historicalSourceCounts.eatCheckIns += 1;
            return eatCounts.get(id) || 0;
        });
        historicalTurnout = turnouts.length ? turnouts.reduce((sum, value) => sum + value, 0) / turnouts.length : null;
    }

    const hasHistory = historicalTurnout !== null;
    const appliedWeights = hasHistory
        ? config.weights
        : { currentCheckIns: 1, historicalTurnout: 0 };
    const expectedAttendance = hasHistory
        ? currentEatCount * appliedWeights.currentCheckIns + historicalTurnout * appliedWeights.historicalTurnout
        : currentEatCount;

    const dishRecommendations = (meal.dishes || []).map((dishName) => {
        const servingSizeKg = getServingSize(dishName, config.servingSizesKg);
        if (servingSizeKg === null) {
            return { dishName, servingSizeKg: null, recommendedQuantityKg: null, status: "MISSING_SERVING_SIZE" };
        }
        return {
            dishName,
            servingSizeKg,
            recommendedQuantityKg: roundUpToThousandth(expectedAttendance * servingSizeKg * (1 + config.safetyBuffer)),
            status: "RECOMMENDED"
        };
    });

    const explanation = hasHistory
        ? `Expected attendance = current EAT check-ins (${currentEatCount}) × ${roundTo(appliedWeights.currentCheckIns, 4)} + average historical turnout (${roundTo(historicalTurnout)}) × ${roundTo(appliedWeights.historicalTurnout, 4)}. Dish quantities apply the ${roundTo(config.safetyBuffer * 100)}% safety buffer and round up to 0.001 kg.`
        : `Historical comparable meals are unavailable. Expected attendance falls back to current EAT check-ins (${currentEatCount}); SKIP check-ins are excluded. Dish quantities apply the ${roundTo(config.safetyBuffer * 100)}% safety buffer and round up to 0.001 kg.`;

    return {
        mealId: String(meal._id),
        expectedAttendance: roundTo(expectedAttendance),
        currentEatCount,
        historicalTurnout: historicalTurnout === null ? null : roundTo(historicalTurnout),
        historicalMealCount: historicalMeals.length,
        historicalSourceCounts,
        configuredWeights: config.configuredWeights,
        appliedWeights,
        safetyBuffer: config.safetyBuffer,
        dishes: dishRecommendations,
        explanation
    };
}

module.exports = { getRecommendations, estimateActualAttendance, roundUpToThousandth };
