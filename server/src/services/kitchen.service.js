const mongoose = require("mongoose");
const KitchenRecord = require("../models/KitchenRecord");
const Meal = require("../models/Meal");
const Hostel = require("../models/Hostel");
const ApiError = require("../utils/ApiError");
const { getPageParams, getPagination } = require("../utils/pagination");

function assertManager(auth) {
    if (!["ADMIN", "KITCHEN_STAFF"].includes(auth.role)) throw new ApiError(403, "You are not authorized to access kitchen records", "FORBIDDEN");
    if (auth.role === "KITCHEN_STAFF" && !auth.hostelId) throw new ApiError(403, "Your account is not assigned to a hostel", "HOSTEL_REQUIRED");
}

function scopedQuery(auth, hostelId) {
    assertManager(auth);
    if (auth.role === "KITCHEN_STAFF") {
        if (hostelId && String(hostelId) !== String(auth.hostelId)) throw new ApiError(403, "You are not authorized to access this hostel", "FORBIDDEN");
        return { hostelId: auth.hostelId };
    }
    return hostelId ? { hostelId } : {};
}

function validateDishQuantities(dishes) {
    for (const dish of dishes || []) {
        if (dish.leftoverQuantityKg > dish.preparedQuantityKg) {
            throw new ApiError(400, "Dish leftover quantity cannot exceed its prepared quantity", "INVALID_QUANTITY");
        }
    }
}

async function getMeal(mealId) {
    if (!mongoose.Types.ObjectId.isValid(mealId)) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    const meal = await Meal.findById(mealId);
    if (!meal) throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    return meal;
}

function validateTotals(prepared, leftover) {
    if (prepared < 0 || leftover < 0 || leftover > prepared) {
        throw new ApiError(400, "Quantities must be non-negative and leftovers cannot exceed preparation", "INVALID_QUANTITY");
    }
}

async function create(input, auth) {
    assertManager(auth);
    validateTotals(input.preparedQuantityKg, input.leftoverQuantityKg);
    validateDishQuantities(input.dishes);
    const meal = await getMeal(input.mealId);
    if (auth.role === "KITCHEN_STAFF" && String(meal.hostelId) !== String(auth.hostelId)) {
        throw new ApiError(404, "Meal not found", "MEAL_NOT_FOUND");
    }
    const hostel = await Hostel.findOne({ _id: meal.hostelId, status: "ACTIVE" });
    if (!hostel) throw new ApiError(409, "Kitchen operations are unavailable for an inactive hostel", "HOSTEL_INACTIVE");
    return KitchenRecord.create({
        ...input,
        mealId: meal._id,
        hostelId: meal.hostelId,
        recordedBy: auth.userId
    });
}

function buildRecordQuery(filters, auth) {
    const query = scopedQuery(auth, filters.hostelId);
    if (filters.from || filters.to) {
        query.createdAt = {};
        if (filters.from) query.createdAt.$gte = new Date(filters.from);
        if (filters.to) query.createdAt.$lte = new Date(filters.to);
    }
    return query;
}

async function list(filters, auth) {
    const query = buildRecordQuery(filters, auth);
    const { page, limit, skip } = getPageParams(filters);
    const [totalItems, items] = await Promise.all([
        KitchenRecord.countDocuments(query),
        KitchenRecord.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit)
    ]);
    return { items, pagination: getPagination(page, limit, totalItems) };
}

async function get(id, auth) {
    const scope = scopedQuery(auth);
    if (!mongoose.Types.ObjectId.isValid(id)) throw new ApiError(404, "Kitchen record not found", "KITCHEN_RECORD_NOT_FOUND");
    const record = await KitchenRecord.findOne({ _id: id, ...scope });
    if (!record) throw new ApiError(404, "Kitchen record not found", "KITCHEN_RECORD_NOT_FOUND");
    return record;
}

async function update(id, input, auth) {
    const record = await get(id, auth);
    const hostel = await Hostel.findOne({ _id: record.hostelId, status: "ACTIVE" });
    if (!hostel) throw new ApiError(409, "Kitchen operations are unavailable for an inactive hostel", "HOSTEL_INACTIVE");
    const prepared = input.preparedQuantityKg ?? record.preparedQuantityKg;
    const leftover = input.leftoverQuantityKg ?? record.leftoverQuantityKg;
    validateTotals(prepared, leftover);
    validateDishQuantities(input.dishes);
    Object.assign(record, input);
    return record.save();
}

function quantitySummary(record) {
    return {
        preparedQuantityKg: record.preparedQuantityKg,
        leftoverQuantityKg: record.leftoverQuantityKg,
        servedQuantityKg: record.preparedQuantityKg - record.leftoverQuantityKg,
        wasteQuantityKg: record.leftoverQuantityKg,
        wastePercentage: record.preparedQuantityKg === 0 ? 0 : Number((record.leftoverQuantityKg / record.preparedQuantityKg * 100).toFixed(2))
    };
}

async function dashboard(filters, auth) {
    const query = buildRecordQuery(filters, auth);
    const records = await KitchenRecord.find(query).sort({ createdAt: -1, _id: -1 });
    const totals = records.reduce((sum, record) => {
        sum.preparedQuantityKg += record.preparedQuantityKg;
        sum.leftoverQuantityKg += record.leftoverQuantityKg;
        sum.servedQuantityKg += record.preparedQuantityKg - record.leftoverQuantityKg;
        sum.wasteQuantityKg += record.leftoverQuantityKg;
        return sum;
    }, { preparedQuantityKg: 0, leftoverQuantityKg: 0, servedQuantityKg: 0, wasteQuantityKg: 0 });
    return {
        ...totals,
        wastePercentage: totals.preparedQuantityKg === 0 ? 0 : Number((totals.wasteQuantityKg / totals.preparedQuantityKg * 100).toFixed(2)),
        mealWiseBreakdown: records.map((record) => ({
            mealId: String(record.mealId),
            hostelId: String(record.hostelId),
            ...quantitySummary(record),
            shortageOccurred: record.shortageOccurred
        }))
    };
}

module.exports = { create, list, get, update, dashboard, quantitySummary };
