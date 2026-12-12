const mongoose = require("mongoose");

const quantity = { type: Number, required: true, min: 0 };
const dishSchema = new mongoose.Schema({
    dishName: { type: String, required: true, trim: true, maxlength: 120 },
    preparedQuantityKg: quantity,
    leftoverQuantityKg: { ...quantity, validate: { validator(value) { return value <= this.preparedQuantityKg; }, message: "Dish leftovers cannot exceed dish preparation" } }
}, { _id: false });

const kitchenRecordSchema = new mongoose.Schema({
    mealId: { type: mongoose.Schema.Types.ObjectId, ref: "Meal", required: true },
    hostelId: { type: mongoose.Schema.Types.ObjectId, ref: "Hostel", required: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    preparedQuantityKg: quantity,
    leftoverQuantityKg: { ...quantity, validate: { validator(value) { return value <= this.preparedQuantityKg; }, message: "Leftover quantity cannot exceed prepared quantity" } },
    actualAttendance: { type: Number, min: 0, validate: { validator(value) { return value == null || Number.isInteger(value); }, message: "Actual attendance must be a non-negative integer" }, default: undefined },
    shortageOccurred: { type: Boolean, required: true, default: false },
    shortageDetails: { type: String, trim: true, maxlength: 1000 },
    notes: { type: String, trim: true, maxlength: 2000 },
    dishes: { type: [dishSchema], default: [] }
}, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });

kitchenRecordSchema.virtual("servedQuantityKg").get(function getServedQuantity() {
    return this.preparedQuantityKg - this.leftoverQuantityKg;
});
kitchenRecordSchema.virtual("wasteQuantityKg").get(function getWasteQuantity() {
    return this.leftoverQuantityKg;
});
kitchenRecordSchema.virtual("wastePercentage").get(function getWastePercentage() {
    return this.preparedQuantityKg === 0 ? 0 : Number((this.leftoverQuantityKg / this.preparedQuantityKg * 100).toFixed(2));
});

kitchenRecordSchema.index({ mealId: 1 }, { unique: true });
kitchenRecordSchema.index({ hostelId: 1, createdAt: -1, _id: -1 });
kitchenRecordSchema.index({ createdAt: -1, _id: -1 });
module.exports = mongoose.models.KitchenRecord || mongoose.model("KitchenRecord", kitchenRecordSchema);
