require("dotenv").config();
const bcrypt = require("bcryptjs");
const connectDB = require("../src/config/db");
const Hostel = require("../src/models/Hostel");
const User = require("../src/models/User");

function parseJsonEnv(name, fallback) {
    if (!process.env[name]) return fallback;
    try { return JSON.parse(process.env[name]); }
    catch (_error) { throw new Error(`${name} must contain valid JSON`); }
}

function requiredEnv(name) {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`${name} is required`);
    return value;
}

async function seed() {
    const mongoUri = requiredEnv("MONGO_URI");
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
        throw new Error("JWT_SECRET must contain at least 32 characters");
    }
    const hostels = parseJsonEnv("SEED_HOSTELS", []);
    const kitchenStaff = parseJsonEnv("SEED_KITCHEN_STAFF", []);
    if (!Array.isArray(hostels) || !Array.isArray(kitchenStaff)) {
        throw new Error("SEED_HOSTELS and SEED_KITCHEN_STAFF must be JSON arrays");
    }
    const admin = {
        name: requiredEnv("SEED_ADMIN_NAME"),
        email: requiredEnv("SEED_ADMIN_EMAIL").toLowerCase(),
        password: requiredEnv("SEED_ADMIN_PASSWORD")
    };
    if (admin.password.length < 8 || admin.password.length > 128) throw new Error("SEED_ADMIN_PASSWORD must be 8 to 128 characters");

    await connectDB();
    const hostelByName = new Map();
    for (const item of hostels) {
        if (!item || typeof item.name !== "string" || !item.name.trim() || typeof item.location !== "string" || !item.location.trim()) {
            throw new Error("Each SEED_HOSTELS entry needs a name and location");
        }
        const name = item.name.trim();
        const hostel = await Hostel.findOneAndUpdate(
            { name },
            { $setOnInsert: { name, location: item.location.trim(), status: "ACTIVE" } },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        hostelByName.set(name, hostel);
    }

    const adminHash = await bcrypt.hash(admin.password, 12);
    await User.updateOne(
        { email: admin.email },
        { $setOnInsert: { name: admin.name, email: admin.email, password: adminHash, role: "ADMIN", hostelId: null } },
        { upsert: true }
    );

    for (const staff of kitchenStaff) {
        if (!staff || typeof staff.name !== "string" || typeof staff.email !== "string" || typeof staff.password !== "string" || typeof staff.hostelName !== "string") {
            throw new Error("Each SEED_KITCHEN_STAFF entry needs name, email, password, and hostelName");
        }
        if (staff.password.length < 8 || staff.password.length > 128) throw new Error("Kitchen staff passwords must be 8 to 128 characters");
        const hostel = hostelByName.get(staff.hostelName.trim()) || await Hostel.findOne({ name: staff.hostelName.trim() });
        if (!hostel) throw new Error(`Hostel for kitchen staff account is not configured: ${staff.hostelName}`);
        const email = staff.email.trim().toLowerCase();
        const passwordHash = await bcrypt.hash(staff.password, 12);
        await User.updateOne(
            { email },
            { $setOnInsert: { name: staff.name.trim(), email, password: passwordHash, role: "KITCHEN_STAFF", hostelId: hostel._id } },
            { upsert: true }
        );
    }

    console.log(`Seed complete: processed ${hostels.length} hostel(s), initial admin, and ${kitchenStaff.length} kitchen staff account(s).`);
}

seed().catch((error) => {
    console.error(JSON.stringify({ level: "error", event: "seed_failed", errorType: error.name || "Error" }));
    process.exitCode = 1;
}).finally(async () => {
    const mongoose = require("mongoose");
    await mongoose.disconnect();
});
