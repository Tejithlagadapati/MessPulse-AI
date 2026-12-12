const { z } = require("zod");

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Invalid calendar date");
const id = z.string().regex(/^[a-f\d]{24}$/i, "Invalid hostelId");
const range = {
    from: dateSchema,
    to: dateSchema
};
const base = {
    ...range,
    hostelId: id.optional()
};
const dateRangeValid = ({ from, to }) => from <= to;

const participationQuerySchema = z.object({
    ...base,
    mealType: z.enum(["BREAKFAST", "LUNCH", "DINNER"]).optional()
}).strict().refine(dateRangeValid, { path: ["to"], message: "from must be on or before to" });
const mealsQuerySchema = z.object(base).strict().refine(dateRangeValid, { path: ["to"], message: "from must be on or before to" });
const kitchenQuerySchema = z.object(base).strict().refine(dateRangeValid, { path: ["to"], message: "from must be on or before to" });
const hostelsQuerySchema = z.object(range).strict().refine(dateRangeValid, { path: ["to"], message: "from must be on or before to" });

module.exports = { participationQuerySchema, mealsQuerySchema, kitchenQuerySchema, hostelsQuerySchema };
