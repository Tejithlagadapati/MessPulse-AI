const { z } = require("zod");

const id = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const dishRating = z.object({ dishName: z.string().trim().min(1).max(120), rating: z.number().int().min(1).max(5) }).strict();
const fields = {
    overallRating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(1000).optional(),
    dishRatings: z.array(dishRating).max(20).optional()
};
const createFeedbackSchema = z.object({ mealId: id, ...fields }).strict();
const updateFeedbackSchema = z.object(fields).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required");
module.exports = { id, createFeedbackSchema, updateFeedbackSchema };
