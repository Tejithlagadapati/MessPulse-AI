const mongoose = require("mongoose");

const hostelSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 120 },
    location: { type: String, required: true, trim: true, maxlength: 200 },
    status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE", required: true }
}, { timestamps: true });

hostelSchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });
hostelSchema.index({ status: 1, name: 1, _id: 1 });
module.exports = mongoose.models.Hostel || mongoose.model("Hostel", hostelSchema);
