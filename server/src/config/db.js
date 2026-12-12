
const mongoose = require("mongoose");

const connectDB = async () => {
    try {
        const connection = await mongoose.connect(
            process.env.MONGO_URI,
            {
                serverSelectionTimeoutMS: 10000,
                autoIndex: process.env.NODE_ENV !== "production"
            }
        );

        console.log(JSON.stringify({ level: "info", event: "mongodb_connected" }));

    } catch (error) {
        throw error;
    }
};

module.exports = connectDB;
