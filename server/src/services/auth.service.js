const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Hostel = require("../models/Hostel");
const ApiError = require("../utils/ApiError");

function createToken(user) {
    if (!process.env.JWT_SECRET) throw new ApiError(500, "Authentication is not configured", "CONFIGURATION_ERROR");
    return jwt.sign({ role: user.role, hostelId: user.hostelId ? String(user.hostelId) : null }, process.env.JWT_SECRET, {
        subject: String(user._id), expiresIn: process.env.JWT_EXPIRES_IN || "1h", algorithm: "HS256"
    });
}

async function register({ name, email, password, hostelId }) {
    const hostel = await Hostel.findOne({ _id: hostelId, status: "ACTIVE" });
    if (!hostel) throw new ApiError(400, "Hostel does not exist or is inactive", "INVALID_HOSTEL");
    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hash, role: "STUDENT", hostelId: hostel._id });
    return { user: user.toJSON(), token: createToken(user) };
}

async function login({ email, password }) {
    const user = await User.findOne({ email }).select("+password");
    const matches = user ? await bcrypt.compare(password, user.password) : false;
    if (!matches) throw new ApiError(401, "Invalid email or password", "INVALID_CREDENTIALS");
    return { user: user.toJSON(), token: createToken(user) };
}

async function getCurrentUser(id) {
    const user = await User.findById(id);
    if (!user) throw new ApiError(401, "Invalid or expired token", "INVALID_TOKEN");
    return user.toJSON();
}

module.exports = { register, login, getCurrentUser };
