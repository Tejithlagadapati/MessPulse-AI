const service = require("../services/feedback.service");
const digestService = require("../services/feedback-digest.service");

async function create(req, res, next) {
    try { res.status(201).json({ success: true, data: { feedback: await service.create(req.validatedBody, req.auth) } }); }
    catch (error) { next(error); }
}
async function listMine(req, res, next) {
    try {
        const result = await service.listMine(req.auth, req.validatedQuery);
        res.status(200).json({ success: true, data: { feedback: result.items, pagination: result.pagination } });
    }
    catch (error) { next(error); }
}
async function getMeal(req, res, next) {
    try { res.status(200).json({ success: true, data: await service.getMealFeedback(req.params.mealId, req.auth, req.validatedQuery) }); }
    catch (error) { next(error); }
}
async function update(req, res, next) {
    try { res.status(200).json({ success: true, data: { feedback: await service.update(req.params.id, req.validatedBody, req.auth) } }); }
    catch (error) { next(error); }
}
async function getMealDigest(req, res, next) {
    try {
        const digest = await digestService.getDigest(req.params.mealId, req.auth);
        res.status(200).json({ success: true, data: { digest } });
    } catch (error) { next(error); }
}
module.exports = { create, listMine, getMeal, getMealDigest, update };
