const mongoose = require("mongoose");

const checkInSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    mealId: { type: mongoose.Schema.Types.ObjectId, ref: "Meal", required: true },
    hostelId: { type: mongoose.Schema.Types.ObjectId, ref: "Hostel", required: true },
    status: { type: String, enum: ["EAT", "SKIP"], required: true }
}, { timestamps: true });

checkInSchema.index({ userId: 1, mealId: 1 }, { unique: true });
checkInSchema.index({ mealId: 1, status: 1 });
checkInSchema.index({ userId: 1, createdAt: -1, _id: -1 });
module.exports = mongoose.models.CheckIn || mongoose.model("CheckIn", checkInSchema);
