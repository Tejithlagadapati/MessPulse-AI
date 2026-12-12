const { z } = require("zod");

const paginationFields = {
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20)
};

const paginationQuerySchema = z.object(paginationFields).strict();

module.exports = { paginationFields, paginationQuerySchema };
