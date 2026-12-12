
const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/auth.routes");
const mealRoutes = require("./routes/meal.routes");
const checkinRoutes = require("./routes/checkin.routes");
const feedbackRoutes = require("./routes/feedback.routes");
const kitchenRoutes = require("./routes/kitchen.routes");
const preparationRoutes = require("./routes/preparation.routes");
const hostelRoutes = require("./routes/hostel.routes");
const analyticsRoutes = require("./routes/analytics.routes");
const { errorHandler } = require("./middleware/error.middleware");
const { securityHeaders, requestContext } = require("./middleware/security.middleware");

const app = express();

// Middleware
app.disable("x-powered-by");
app.use(securityHeaders);
app.use(requestContext);
app.use(cors({
    origin: process.env.CLIENT_URL || false,
    credentials: true
}));

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));

app.use("/api/auth", authRoutes);
app.use("/api/meals", mealRoutes);
app.use("/api/checkins", checkinRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/kitchen", kitchenRoutes);
app.use("/api/preparation", preparationRoutes);
app.use("/api/hostels", hostelRoutes);
app.use("/api/analytics", analyticsRoutes);

// Health check API
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "MessPulse AI API is running",
        timestamp: new Date().toISOString()
    });
});

// Handle unknown routes
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API route not found"
    });
});

// Global error handler
app.use(errorHandler);

module.exports = app;
