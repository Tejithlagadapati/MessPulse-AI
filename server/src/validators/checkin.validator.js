const { z } = require("zod");

const id = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const checkInSchema = z.object({ mealId: id, status: z.enum(["EAT", "SKIP"]) }).strict();
const updateCheckInSchema = z.object({ status: z.enum(["EAT", "SKIP"]) }).strict();
module.exports = { checkInSchema, updateCheckInSchema };
