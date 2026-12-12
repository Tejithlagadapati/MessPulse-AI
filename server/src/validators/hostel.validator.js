const { z } = require("zod");
const { paginationFields } = require("./pagination.validator");

const id = z.string().regex(/^[a-f\d]{24}$/i, "Invalid hostel id");
const fields = {
    name: z.string().trim().min(1).max(120),
    location: z.string().trim().min(1).max(200)
};

const createHostelSchema = z.object(fields).strict();
const updateHostelSchema = z.object({
    name: fields.name.optional(),
    location: fields.location.optional()
}).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required");
const updateHostelStatusSchema = z.object({ status: z.enum(["ACTIVE", "INACTIVE"]) }).strict();
const listHostelsQuerySchema = z.object({ includeInactive: z.enum(["true", "false"]).optional(), ...paginationFields }).strict();

module.exports = { id, createHostelSchema, updateHostelSchema, updateHostelStatusSchema, listHostelsQuerySchema };
