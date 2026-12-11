const express = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const controller = require("../controllers/meal.controller");
const { createMealSchema, updateMealSchema, listMealsSchema } = require("../validators/meal.validator");

const router = express.Router();
const validateQuery = async (req, res, next) => {
    try {
        req.validatedQuery = await listMealsSchema.parseAsync(req.query);
        next();
    } catch (error) { next(error); }
};
const mealManagers = authorize("ADMIN", "KITCHEN_STAFF");

router.get("/", authenticate, validateQuery, controller.list);
router.get("/:id", authenticate, controller.get);
router.post("/", authenticate, mealManagers, validate(createMealSchema), controller.create);
router.patch("/:id", authenticate, mealManagers, validate(updateMealSchema), controller.update);
router.delete("/:id", authenticate, mealManagers, controller.remove);

module.exports = router;
