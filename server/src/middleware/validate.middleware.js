module.exports = (schema) => async (req, res, next) => {
    try {
        req.validatedBody = await schema.parseAsync(req.body);
        next();
    } catch (error) {
        next(error);
    }
};
