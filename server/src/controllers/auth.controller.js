const authService = require("../services/auth.service");

const register = async (req, res, next) => {
    try { res.status(201).json({ success: true, data: await authService.register(req.validatedBody) }); }
    catch (error) { next(error); }
};
const login = async (req, res, next) => {
    try { res.status(200).json({ success: true, data: await authService.login(req.validatedBody) }); }
    catch (error) { next(error); }
};
const me = async (req, res, next) => {
    try { res.status(200).json({ success: true, data: { user: await authService.getCurrentUser(req.auth.userId) } }); }
    catch (error) { next(error); }
};
module.exports = { register, login, me };
