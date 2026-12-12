const express = require("express");
const controller = require("../controllers/hostel.controller");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const {
    createHostelSchema,
    updateHostelSchema,
    updateHostelStatusSchema,
    listHostelsQuerySchema,
    id: hostelIdSchema
} = require("../validators/hostel.validator");

const router = express.Router();
const validateId = (req, res, next) => {
    const result = hostelIdSchema.safeParse(req.params.id);
    if (!result.success) return next(result.error);
    next();
};
router.get("/", (req, res, next) => {
    listHostelsQuerySchema.parseAsync(req.query)
        .then((query) => { req.validatedQuery = query; next(); })
        .catch(next);
}, (req, res, next) => {
    if (req.validatedQuery.includeInactive === "true") return authenticate(req, res, next);
    next();
}, (req, res, next) => {
    if (req.validatedQuery.includeInactive === "true") return authorize("ADMIN")(req, res, next);
    next();
}, controller.list);

router.post("/", authenticate, authorize("ADMIN"), validate(createHostelSchema), controller.create);
router.patch("/:id/status", authenticate, authorize("ADMIN"), validateId, validate(updateHostelStatusSchema), controller.updateStatus);
router.patch("/:id", authenticate, authorize("ADMIN"), validateId, validate(updateHostelSchema), controller.update);

module.exports = router;
