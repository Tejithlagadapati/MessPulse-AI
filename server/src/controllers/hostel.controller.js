const hostelService = require("../services/hostel.service");

async function listActive(req, res, next) {
    try {
        const hostels = await hostelService.listActiveHostels();
        res.status(200).json({ success: true, data: { hostels } });
    } catch (error) { next(error); }
}

module.exports = { listActive };
