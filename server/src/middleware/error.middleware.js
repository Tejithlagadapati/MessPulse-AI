const { ZodError } = require("zod");
const ApiError = require("../utils/ApiError");

function errorHandler(err, req, res, next) {
    if (res.headersSent) return next(err);
    let status = err.status || 500;
    let message = err.message || "Internal server error";
    let code = err.code || "INTERNAL_ERROR";
    let details;
    if (err instanceof ZodError) {
        status = 400; message = "Invalid request data"; code = "VALIDATION_ERROR";
        details = err.issues.map(({ path, message: issue }) => ({ path: path.join("."), message: issue }));
    } else if (err.code === 11000) {
        status = 409;
        if (err.keyPattern?.mealId && !err.keyPattern?.userId) {
            message = "A kitchen record already exists for this meal";
            code = "DUPLICATE_KITCHEN_RECORD";
        } else if (err.keyPattern?.userId && err.keyPattern?.mealId) {
            if (req.originalUrl.startsWith("/api/checkins")) {
                message = "A check-in already exists for this meal";
                code = "DUPLICATE_CHECKIN";
            } else {
                message = "Feedback has already been submitted for this meal";
                code = "DUPLICATE_FEEDBACK";
            }
        } else if (err.keyPattern?.hostelId && err.keyPattern?.date && err.keyPattern?.mealType) {
            message = "A meal already exists for this hostel, date, and meal type";
            code = "DUPLICATE_MEAL";
        } else {
            message = "An account with this email already exists";
            code = "DUPLICATE_EMAIL";
        }
    } else if (err.name === "ValidationError" || err.name === "CastError") {
        status = 400; message = "Invalid request data"; code = "VALIDATION_ERROR";
    } else if (!(err instanceof ApiError) && status === 500) {
        console.error(err);
        message = "Internal server error";
    }
    const body = { success: false, error: { code, message } };
    if (details) body.error.details = details;
    res.status(status).json(body);
}
module.exports = { errorHandler };
