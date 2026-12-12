const mongoose = require("mongoose");

const mealSchema = new mongoose.Schema({
    // A calendar day, independent of the caller's timezone.
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    mealType: { type: String, enum: ["BREAKFAST", "LUNCH", "DINNER"], required: true },
    hostelId: { type: mongoose.Schema.Types.ObjectId, ref: "Hostel", required: true },
    dishes: { type: [{ type: String, trim: true, required: true }], default: [] },
    cutoffTime: { type: Date, required: true },
    status: { type: String, enum: ["SCHEDULED", "OPEN", "CLOSED", "CANCELLED"], default: "SCHEDULED", required: true }
}, { timestamps: true });

mealSchema.index({ hostelId:  1, date: 1, mealType: 1 }, { unique: true });
mealSchema.index({ date: 1, hostelId: 1, mealType: 1 });
mealSchema.index({ date: 1, mealType: 1, _id: 1 });
module.exports = mongoose.models.Meal || mongoose.model("Meal", mealSchema);
