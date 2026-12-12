const express = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const controller = require("../controllers/checkin.controller");
const { checkInSchema, updateCheckInSchema } = require("../validators/checkin.validator");
const { paginationQuerySchema } = require("../validators/pagination.validator");

const router = express.Router();
router.use(authenticate, authorize("STUDENT"));
router.post("/", validate(checkInSchema), controller.create);
router.get("/my", async (req, res, next) => {
    try { req.validatedQuery = await paginationQuerySchema.parseAsync(req.query); next(); }
    catch (error) { next(error); }
}, controller.listMine);
router.patch("/:id", validate(updateCheckInSchema), controller.update);
module.exports = router;
