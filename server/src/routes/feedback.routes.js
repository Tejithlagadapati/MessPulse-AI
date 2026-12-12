const express = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const controller = require("../controllers/feedback.controller");
const { createFeedbackSchema, updateFeedbackSchema } = require("../validators/feedback.validator");
const { id } = require("../validators/feedback.validator");

const router = express.Router();
router.use(authenticate);
router.post("/", authorize("STUDENT"), validate(createFeedbackSchema), controller.create);
router.get("/my", authorize("STUDENT"), controller.listMine);
router.get("/meal/:mealId/digest", authorize("ADMIN", "KITCHEN_STAFF"), (req, res, next) => {
    const result = id.safeParse(req.params.mealId);
    if (!result.success) return next(result.error);
    next();
}, controller.getMealDigest);
router.get("/meal/:mealId", authorize("ADMIN", "KITCHEN_STAFF"), controller.getMeal);
router.patch("/:id", authorize("STUDENT"), validate(updateFeedbackSchema), controller.update);
module.exports = router;
