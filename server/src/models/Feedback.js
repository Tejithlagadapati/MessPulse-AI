const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    mealId: { type: mongoose.Schema.Types.ObjectId, ref: "Meal", required: true },
    hostelId: { type: mongoose.Schema.Types.ObjectId, ref: "Hostel", required: true },
    overallRating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, trim: true, maxlength: 1000, default: "" },
    dishRatings: [{
        dishName: { type: String, trim: true, required: true, maxlength: 120 },
        rating: { type: Number, min: 1, max: 5, required: true }
    }]
}, { timestamps: true });

feedbackSchema.index({ userId: 1, mealId: 1 }, { unique: true });
feedbackSchema.index({ userId: 1, createdAt: -1, _id: -1 });
feedbackSchema.index({ hostelId: 1, mealId: 1, createdAt: -1, _id: -1 });
module.exports = mongoose.models.Feedback || mongoose.model("Feedback", feedbackSchema);
