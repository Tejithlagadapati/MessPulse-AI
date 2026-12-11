const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ["STUDENT", "KITCHEN_STAFF", "ADMIN"], default: "STUDENT", required: true },
    hostelId: { type: mongoose.Schema.Types.ObjectId, ref: "Hostel", default: null }
}, { timestamps: true, toJSON: { transform(_doc, ret) { delete ret.password; delete ret.__v; return ret; } } });

userSchema.index({ hostelId: 1, role: 1 });
module.exports = mongoose.models.User || mongoose.model("User", userSchema);
