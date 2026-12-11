const service = require("../services/checkin.service");

async function create(req, res, next) {
    try { res.status(201).json({ success: true, data: { checkIn: await service.create(req.validatedBody, req.auth) } }); }
    catch (error) { next(error); }
}
async function listMine(req, res, next) {
    try { res.status(200).json({ success: true, data: { checkIns: await service.listMine(req.auth) } }); }
    catch (error) { next(error); }
}
async function update(req, res, next) {
    try { res.status(200).json({ success: true, data: { checkIn: await service.update(req.params.id, req.validatedBody, req.auth) } }); }
    catch (error) { next(error); }
}
module.exports = { create, listMine, update };
