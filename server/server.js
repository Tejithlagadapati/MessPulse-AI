
require("dotenv").config();

const app = require("./src/app");
const connectDB = require("./src/config/db");

const PORT = process.env.PORT || 5000;

function validateEnvironment() {
    const missing = ["MONGO_URI", "JWT_SECRET", "CLIENT_URL"].filter((key) => !process.env[key]);
    if (missing.length) throw new Error(`Required environment variables are missing: ${missing.join(", ")}`);
    if (process.env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET must contain at least 32 characters");
    try {
        const url = new URL(process.env.CLIENT_URL);
        if (!["http:", "https:"].includes(url.protocol)) throw new Error();
    } catch (_error) {
        throw new Error("CLIENT_URL must be a valid http or https origin");
    }
}

const startServer = async () => {
    try {
        validateEnvironment();

        await connectDB();

        app.listen(PORT, () => {
            console.log(`MessPulse server running on port ${PORT}`);
            console.log(`Environment: ${process.env.NODE_ENV}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
