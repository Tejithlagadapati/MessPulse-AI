const mongoose = require("mongoose");
const Hostel = require("../models/Hostel");
const ApiError = require("../utils/ApiError");
const { getPageParams, getPagination } = require("../utils/pagination");

function assertAdmin(auth) {
    if (auth?.role !== "ADMIN") throw new ApiError(403, "Only administrators can manage hostels", "FORBIDDEN");
}

function validId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

async function listHostels(includeInactive, auth, filters = {}) {
    if (includeInactive) assertAdmin(auth);
    const showAll = includeInactive === true && auth?.role === "ADMIN";
    const query = showAll ? {} : { status: "ACTIVE" };
    const { page, limit, skip } = getPageParams(filters);
    const [totalItems, items] = await Promise.all([
        Hostel.countDocuments(query),
        Hostel.find(query)
        .select(showAll ? "_id name location status createdAt updatedAt" : "_id name")
        .sort({ name: 1, _id: 1 }).skip(skip).limit(limit).lean()
    ]);
    return { items, pagination: getPagination(page, limit, totalItems) };
}

async function createHostel(input, auth) {
    assertAdmin(auth);
    try {
        return await Hostel.create(input);
    } catch (error) {
        if (error.code === 11000) throw new ApiError(409, "A hostel with this name already exists", "DUPLICATE_HOSTEL_NAME");
        throw error;
    }
}

async function getHostel(id) {
    if (!validId(id)) throw new ApiError(404, "Hostel not found", "HOSTEL_NOT_FOUND");
    const hostel = await Hostel.findById(id);
    if (!hostel) throw new ApiError(404, "Hostel not found", "HOSTEL_NOT_FOUND");
    return hostel;
}

async function updateHostel(id, input, auth) {
    assertAdmin(auth);
    const hostel = await getHostel(id);
    Object.assign(hostel, input);
    try {
        return await hostel.save();
    } catch (error) {
        if (error.code === 11000) throw new ApiError(409, "A hostel with this name already exists", "DUPLICATE_HOSTEL_NAME");
        throw error;
    }
}

async function updateHostelStatus(id, status, auth) {
    assertAdmin(auth);
    const hostel = await getHostel(id);
    if (hostel.status === status) throw new ApiError(409, `Hostel is already ${status.toLowerCase()}`, "INVALID_HOSTEL_TRANSITION");
    hostel.status = status;
    return hostel.save();
}

async function requireActiveHostel(id) {
    if (!id || !validId(String(id))) throw new ApiError(400, "A valid hostelId is required", "INVALID_HOSTEL");
    const hostel = await Hostel.findOne({ _id: id, status: "ACTIVE" });
    if (!hostel) throw new ApiError(400, "Hostel does not exist or is inactive", "INVALID_HOSTEL");
    return hostel;
}

module.exports = { assertAdmin, listHostels, createHostel, updateHostel, updateHostelStatus, requireActiveHostel };
