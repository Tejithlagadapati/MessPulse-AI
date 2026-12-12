const { z } = require("zod");
const { paginationFields } = require("./pagination.validator");

const id = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const quantity = z.number().finite().min(0);
const actualAttendance = z.number().int().min(0).nullable().optional();
const dish = z.object({
    dishName: z.string().trim().min(1).max(120),
    preparedQuantityKg: quantity,
    leftoverQuantityKg: quantity
}).strict().refine((value) => value.leftoverQuantityKg <= value.preparedQuantityKg, {
    path: ["leftoverQuantityKg"], message: "Leftover quantity cannot exceed prepared quantity"
});

const createKitchenRecordSchema = z.object({
    mealId: id,
    preparedQuantityKg: quantity,
    leftoverQuantityKg: quantity,
    actualAttendance,
    shortageOccurred: z.boolean().default(false),
    shortageDetails: z.string().trim().max(1000).optional(),
    notes: z.string().trim().max(2000).optional(),
    dishes: z.array(dish).max(50).optional()
}).strict().refine((value) => value.leftoverQuantityKg <= value.preparedQuantityKg, {
    path: ["leftoverQuantityKg"], message: "Leftover quantity cannot exceed prepared quantity"
});

const updateKitchenRecordSchema = z.object({
    preparedQuantityKg: quantity.optional(),
    leftoverQuantityKg: quantity.optional(),
    actualAttendance,
    shortageOccurred: z.boolean().optional(),
    shortageDetails: z.string().trim().max(1000).optional(),
    notes: z.string().trim().max(2000).optional(),
    dishes: z.array(dish).max(50).optional()
}).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required");

const kitchenQuerySchema = z.object({
    ...paginationFields,
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
    hostelId: id.optional()
}).strict().refine(({ from, to }) => !from || !to || new Date(from) <= new Date(to), "from must be on or before to");
const kitchenDashboardQuerySchema = z.object({
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
    hostelId: id.optional()
}).strict().refine(({ from, to }) => !from || !to || new Date(from) <= new Date(to), "from must be on or before to");

module.exports = { createKitchenRecordSchema, updateKitchenRecordSchema, kitchenQuerySchema, kitchenDashboardQuerySchema };
