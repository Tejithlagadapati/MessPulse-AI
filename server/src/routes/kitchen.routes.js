const express = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const controller = require("../controllers/kitchen.controller");
const { createKitchenRecordSchema, updateKitchenRecordSchema, kitchenQuerySchema, kitchenDashboardQuerySchema } = require("../validators/kitchen.validator");

const router = express.Router();
const managers = [authenticate, authorize("ADMIN", "KITCHEN_STAFF")];
const validateQuery = async (req, res, next) => {
    try { req.validatedQuery = await kitchenQuerySchema.parseAsync(req.query); next(); }
    catch (error) { next(error); }
};
const validateDashboardQuery = async (req, res, next) => {
    try { req.validatedQuery = await kitchenDashboardQuerySchema.parseAsync(req.query); next(); }
    catch (error) { next(error); }
};

router.get("/records/dashboard", ...managers, validateDashboardQuery, controller.dashboard);
router.post("/records", ...managers, validate(createKitchenRecordSchema), controller.create);
router.get("/records", ...managers, validateQuery, controller.list);
router.get("/records/:id", ...managers, controller.get);
router.patch("/records/:id", ...managers, validate(updateKitchenRecordSchema), controller.update);
module.exports = router;
