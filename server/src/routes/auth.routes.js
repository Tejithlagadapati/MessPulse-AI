const express = require("express");
const controller = require("../controllers/auth.controller");
const validate = require("../middleware/validate.middleware");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { registerSchema, loginSchema } = require("../validators/auth.validator");
const { loginRateLimiter } = require("../middleware/rate-limit.middleware");
const router = express.Router();
router.post("/register", validate(registerSchema), controller.register);
router.post("/login", loginRateLimiter, validate(loginSchema), controller.login);
router.get("/me", authenticate, controller.me);
router.get("/protected-test", authenticate, authorize("ADMIN"), (req, res) => {
    res.status(200).json({ success: true, data: { message: "Authorized", userId: req.auth.userId, role: req.auth.role } });
});
router.post("/logout", authenticate, (req, res) => {
    res.status(200).json({ success: true, message: "Logged out. Discard the bearer token on the client." });
});
module.exports = router;
