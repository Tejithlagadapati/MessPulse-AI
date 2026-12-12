const express = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const controller = require("../controllers/feedback.controller");
const { createFeedbackSchema, updateFeedbackSchema } = require("../validators/feedback.validator");
const { id } = require("../validators/feedback.validator");
const { paginationQuerySchema } = require("../validators/pagination.validator");
const { digestRateLimiter } = require("../middleware/rate-limit.middleware");

const router = express.Router();
router.use(authenticate);
router.post("/", authorize("STUDENT"), validate(createFeedbackSchema), controller.create);
router.get("/my", authorize("STUDENT"), async (req, res, next) => {
    try { req.validatedQuery = await paginationQuerySchema.parseAsync(req.query); next(); }
    catch (error) { next(error); }
}, controller.listMine);
router.get("/meal/:mealId/digest", authorize("ADMIN", "KITCHEN_STAFF"), digestRateLimiter, (req, res, next) => {
    const result = id.safeParse(req.params.mealId);
    if (!result.success) return next(result.error);
    next();
}, controller.getMealDigest);
router.get("/meal/:mealId", authorize("ADMIN", "KITCHEN_STAFF"), async (req, res, next) => {
    try { req.validatedQuery = await paginationQuerySchema.parseAsync(req.query); next(); }
    catch (error) { next(error); }
}, controller.getMeal);
router.patch("/:id", authorize("STUDENT"), validate(updateFeedbackSchema), controller.update);
module.exports = router;
