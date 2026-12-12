const express = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const controller = require("../controllers/analytics.controller");
const {
    participationQuerySchema,
    mealsQuerySchema,
    hostelsQuerySchema,
    kitchenQuerySchema
} = require("../validators/analytics.validator");

const router = express.Router();
const managers = [authenticate, authorize("ADMIN", "KITCHEN_STAFF")];
function validateQuery(schema) {
    return async (req, res, next) => {
        try { req.validatedQuery = await schema.parseAsync(req.query); next(); }
        catch (error) { next(error); }
    };
}

router.get("/participation", ...managers, validateQuery(participationQuerySchema), controller.participation);
router.get("/meals", ...managers, validateQuery(mealsQuerySchema), controller.meals);
router.get("/hostels", authenticate, authorize("ADMIN"), validateQuery(hostelsQuerySchema), controller.hostels);
router.get("/kitchen", ...managers, validateQuery(kitchenQuerySchema), controller.kitchen);

module.exports = router;
