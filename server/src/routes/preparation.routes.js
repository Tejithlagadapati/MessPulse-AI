const express = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const controller = require("../controllers/preparation.controller");

const router = express.Router();
router.get("/recommendations/:mealId", authenticate, authorize("ADMIN", "KITCHEN_STAFF"), controller.getRecommendations);
module.exports = router;
