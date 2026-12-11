const express = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const controller = require("../controllers/checkin.controller");
const { checkInSchema, updateCheckInSchema } = require("../validators/checkin.validator");

const router = express.Router();
router.use(authenticate, authorize("STUDENT"));
router.post("/", validate(checkInSchema), controller.create);
router.get("/my", controller.listMine);
router.patch("/:id", validate(updateCheckInSchema), controller.update);
module.exports = router;
