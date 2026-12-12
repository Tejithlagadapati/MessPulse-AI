const Hostel = require("../models/Hostel");

async function listActiveHostels() {
    return Hostel.find({ status: "ACTIVE" })
        .select("_id name")
        .sort({ name: 1 })
        .lean();
}

module.exports = { listActiveHostels };
