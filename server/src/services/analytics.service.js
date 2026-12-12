const mongoose = require("mongoose");
const Meal = require("../models/Meal");
const CheckIn = require("../models/CheckIn");
const KitchenRecord = require("../models/KitchenRecord");
const Hostel = require("../models/Hostel");
const ApiError = require("../utils/ApiError");

function getScope(auth, requestedHostelId) {
    if (!auth || !["ADMIN", "KITCHEN_STAFF"].includes(auth.role)) {
        throw new ApiError(403, "You are not authorized to access analytics", "FORBIDDEN");
    }
    if (auth.role === "KITCHEN_STAFF") {
        if (!auth.hostelId) throw new ApiError(403, "Your account is not assigned to a hostel", "HOSTEL_REQUIRED");
        if (requestedHostelId && String(requestedHostelId) !== String(auth.hostelId)) {
            throw new ApiError(403, "You are not authorized to access this hostel", "FORBIDDEN");
        }
        return auth.hostelId;
    }
    return requestedHostelId || null;
}

function mealMatch(filters, auth) {
    const hostelId = getScope(auth, filters.hostelId);
    const match = { date: { $gte: filters.from, $lte: filters.to } };
    if (hostelId) match.hostelId = new mongoose.Types.ObjectId(String(hostelId));
    if (filters.mealType) match.mealType = filters.mealType;
    return match;
}

async function mealRows(filters, auth) {
    return Meal.aggregate([
        { $match: mealMatch(filters, auth) },
        { $sort: { date: 1, mealType: 1, hostelId: 1 } },
        {
            $lookup: {
                from: CheckIn.collection.name,
                let: { currentMealId: "$_id" },
                pipeline: [
                    { $match: { $expr: { $eq: ["$mealId", "$$currentMealId"] } } },
                    { $group: { _id: "$status", count: { $sum: 1 } } }
                ],
                as: "responseCounts"
            }
        },
        {
            $lookup: {
                from: KitchenRecord.collection.name,
                let: { currentMealId: "$_id" },
                pipeline: [
                    { $match: { $expr: { $eq: ["$mealId", "$$currentMealId"] } } },
                    { $limit: 1 },
                    { $project: { preparedQuantityKg: 1, leftoverQuantityKg: 1, shortageOccurred: 1, shortageDetails: 1, actualAttendance: 1 } }
                ],
                as: "kitchenRecords"
            }
        },
        {
            $project: {
                _id: 1, date: 1, mealType: 1, hostelId: 1, status: 1,
                responseCounts: 1, kitchenRecord: { $arrayElemAt: ["$kitchenRecords", 0] }
            }
        }
    ]);
}

function responseCount(row, status) {
    return row.responseCounts?.find((item) => item._id === status)?.count || 0;
}

function mapMealRow(row) {
    const record = row.kitchenRecord;
    const eatResponses = responseCount(row, "EAT");
    const skipResponses = responseCount(row, "SKIP");
    const hasRecord = Boolean(record);
    const prepared = hasRecord ? record.preparedQuantityKg : null;
    const leftover = hasRecord ? record.leftoverQuantityKg : null;
    return {
        mealId: String(row._id),
        hostelId: String(row.hostelId),
        date: row.date,
        mealType: row.mealType,
        status: row.status,
        plannedEatResponses: eatResponses,
        plannedSkipResponses: skipResponses,
        totalResponses: eatResponses + skipResponses,
        estimatedAttendance: null,
        estimatedAttendanceSource: null,
        actualAttendance: record?.actualAttendance ?? null,
        preparedQuantityKg: prepared,
        servedQuantityKg: hasRecord ? prepared - leftover : null,
        leftoverQuantityKg: leftover,
        shortageOccurred: record?.shortageOccurred ?? null,
        shortageDetails: record?.shortageDetails ?? null
    };
}

function totalsFor(rows) {
    return rows.reduce((totals, row) => {
        totals.plannedEatResponses += row.plannedEatResponses;
        totals.plannedSkipResponses += row.plannedSkipResponses;
        totals.totalResponses += row.totalResponses;
        return totals;
    }, { plannedEatResponses: 0, plannedSkipResponses: 0, totalResponses: 0 });
}

function groupParticipation(rows, keyFn, dimensions) {
    const groups = new Map();
    for (const row of rows) {
        const key = keyFn(row);
        let group = groups.get(key);
        if (!group) {
            group = { ...dimensions(row), plannedEatResponses: 0, plannedSkipResponses: 0, totalResponses: 0 };
            groups.set(key, group);
        }
        group.plannedEatResponses += row.plannedEatResponses;
        group.plannedSkipResponses += row.plannedSkipResponses;
        group.totalResponses += row.totalResponses;
    }
    return [...groups.values()];
}

async function participation(filters, auth) {
    const rows = (await mealRows(filters, auth)).map(mapMealRow);
    return {
        ...totalsFor(rows),
        meals: rows.map(({ mealId, hostelId, date, mealType, plannedEatResponses, plannedSkipResponses, totalResponses }) => ({
            mealId, hostelId, date, mealType, plannedEatResponses, plannedSkipResponses, totalResponses
        })),
        dateWise: groupParticipation(rows, (row) => row.date, (row) => ({ date: row.date })),
        mealTypeWise: groupParticipation(rows, (row) => row.mealType, (row) => ({ mealType: row.mealType }))
    };
}

async function meals(filters, auth) {
    return (await mealRows(filters, auth)).map(mapMealRow);
}

async function kitchen(filters, auth) {
    const rows = (await mealRows(filters, auth)).map(mapMealRow);
    const records = rows.filter((row) => row.preparedQuantityKg !== null);
    const totals = records.reduce((sum, row) => {
        sum.preparedQuantityKg += row.preparedQuantityKg;
        sum.servedQuantityKg += row.servedQuantityKg;
        sum.leftoverQuantityKg += row.leftoverQuantityKg;
        sum.shortageMealCount += row.shortageOccurred ? 1 : 0;
        return sum;
    }, { preparedQuantityKg: 0, servedQuantityKg: 0, leftoverQuantityKg: 0, shortageMealCount: 0 });
    const byDate = new Map();
    for (const row of records) {
        const item = byDate.get(row.date) || { date: row.date, preparedQuantityKg: 0, servedQuantityKg: 0, leftoverQuantityKg: 0, shortageMealCount: 0 };
        item.preparedQuantityKg += row.preparedQuantityKg;
        item.servedQuantityKg += row.servedQuantityKg;
        item.leftoverQuantityKg += row.leftoverQuantityKg;
        item.shortageMealCount += row.shortageOccurred ? 1 : 0;
        byDate.set(row.date, item);
    }
    return {
        ...totals,
        estimatedWasteQuantityKg: totals.leftoverQuantityKg,
        estimatedWasteSemantics: "Estimated waste is based on recorded leftovers; it does not confirm food was discarded.",
        meals: records.map(({ mealId, hostelId, date, mealType, preparedQuantityKg, servedQuantityKg, leftoverQuantityKg, shortageOccurred, shortageDetails }) => ({
            mealId, hostelId, date, mealType, preparedQuantityKg, servedQuantityKg, leftoverQuantityKg, shortageOccurred, shortageDetails
        })),
        dateWise: [...byDate.values()]
    };
}

function sumMetrics(rows) {
    return rows.reduce((sum, row) => {
        sum.plannedEatResponses += row.plannedEatResponses;
        sum.plannedSkipResponses += row.plannedSkipResponses;
        sum.totalResponses += row.totalResponses;
        if (row.actualAttendance !== null) {
            sum.recordedActualAttendanceCount += 1;
            sum.recordedActualAttendanceTotal += row.actualAttendance;
        }
        if (row.preparedQuantityKg !== null) {
            sum.kitchenRecordCount += 1;
            sum.preparedQuantityKg += row.preparedQuantityKg;
            sum.servedQuantityKg += row.servedQuantityKg;
            sum.leftoverQuantityKg += row.leftoverQuantityKg;
            if (row.shortageOccurred) sum.shortageMealCount += 1;
        }
        return sum;
    }, {
        plannedEatResponses: 0, plannedSkipResponses: 0, totalResponses: 0,
        estimatedAttendance: null,
        recordedActualAttendanceCount: 0, recordedActualAttendanceTotal: 0, kitchenRecordCount: 0,
        preparedQuantityKg: 0, servedQuantityKg: 0, leftoverQuantityKg: 0, shortageMealCount: 0
    });
}

async function hostels(filters, auth) {
    if (auth?.role !== "ADMIN") throw new ApiError(403, "Only administrators can compare hostels", "FORBIDDEN");
    const [activeHostels, rawRows] = await Promise.all([
        Hostel.aggregate([{ $match: { status: "ACTIVE" } }, { $sort: { name: 1 } }, { $project: { _id: 1, name: 1 } }]),
        mealRows(filters, auth)
    ]);
    const rows = rawRows.map(mapMealRow);
    return activeHostels.map((hostel) => {
        const hostelRows = rows.filter((row) => row.hostelId === String(hostel._id));
        const metrics = sumMetrics(hostelRows);
        if (metrics.recordedActualAttendanceCount === 0) metrics.recordedActualAttendanceTotal = null;
        return { hostelId: String(hostel._id), hostelName: hostel.name, ...metrics };
    });
}

module.exports = { participation, meals, kitchen, hostels, getScope };
