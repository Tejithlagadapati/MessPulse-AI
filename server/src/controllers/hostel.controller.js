const hostelService = require("../services/hostel.service");

async function list(req, res, next) {
    try {
        const result = await hostelService.listHostels(req.validatedQuery.includeInactive === "true", req.auth, req.validatedQuery);
        res.status(200).json({ success: true, data: { hostels: result.items, pagination: result.pagination } });
    } catch (error) { next(error); }
}

async function create(req, res, next) {
    try {
        const hostel = await hostelService.createHostel(req.validatedBody, req.auth);
        res.status(201).json({ success: true, data: { hostel } });
    } catch (error) { next(error); }
}

async function update(req, res, next) {
    try {
        const hostel = await hostelService.updateHostel(req.params.id, req.validatedBody, req.auth);
        res.status(200).json({ success: true, data: { hostel } });
    } catch (error) { next(error); }
}

async function updateStatus(req, res, next) {
    try {
        const hostel = await hostelService.updateHostelStatus(req.params.id, req.validatedBody.status, req.auth);
        res.status(200).json({ success: true, data: { hostel } });
    } catch (error) { next(error); }
}

module.exports = { list, create, update, updateStatus };
