const service = require("../services/feedback.service");

async function create(req, res, next) {
    try { res.status(201).json({ success: true, data: { feedback: await service.create(req.validatedBody, req.auth) } }); }
    catch (error) { next(error); }
}
async function listMine(req, res, next) {
    try { res.status(200).json({ success: true, data: { feedback: await service.listMine(req.auth) } }); }
    catch (error) { next(error); }
}
async function getMeal(req, res, next) {
    try { res.status(200).json({ success: true, data: await service.getMealFeedback(req.params.mealId, req.auth) }); }
    catch (error) { next(error); }
}
async function update(req, res, next) {
    try { res.status(200).json({ success: true, data: { feedback: await service.update(req.params.id, req.validatedBody, req.auth) } }); }
    catch (error) { next(error); }
}
module.exports = { create, listMine, getMeal, update };
