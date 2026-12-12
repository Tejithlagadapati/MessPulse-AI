const { z } = require("zod");
const { paginationFields } = require("./pagination.validator");

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Invalid calendar date");

const cutoffSchema = z.iso.datetime({ offset: true });
const dishesSchema = z.array(z.string().trim().min(1).max(120)).min(1).max(20);
const mealTypeSchema = z.enum(["BREAKFAST", "LUNCH", "DINNER"]);
const statusSchema = z.enum(["SCHEDULED", "OPEN", "CLOSED", "CANCELLED"]);

const createMealSchema = z.object({
    date: dateSchema,
    mealType: mealTypeSchema,
    hostelId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid hostelId"),
    dishes: dishesSchema,
    cutoffTime: cutoffSchema,
    status: statusSchema.optional()
}).strict();

const updateMealSchema = z.object({
    date: dateSchema.optional(),
    mealType: mealTypeSchema.optional(),
    dishes: dishesSchema.optional(),
    cutoffTime: cutoffSchema.optional(),
    status: statusSchema.optional()
}).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required");

const listMealsSchema = z.object({
    ...paginationFields,
    date: dateSchema.optional(),
    from: dateSchema.optional(),
    to: dateSchema.optional(),
    hostelId: z.string().regex(/^[a-f\d]{24}$/i).optional()
}).strict().refine(({ from, to }) => !from || !to || from <= to, "from must be on or before to");

module.exports = { createMealSchema, updateMealSchema, listMealsSchema };
