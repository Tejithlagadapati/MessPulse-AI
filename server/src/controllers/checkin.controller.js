const service = require("../services/checkin.service");

async function create(req, res, next) {
    try { res.status(201).json({ success: true, data: { checkIn: await service.create(req.validatedBody, req.auth) } }); }
    catch (error) { next(error); }
}
async function listMine(req, res, next) {
    try {
        const result = await service.listMine(req.auth, req.validatedQuery);
        res.status(200).json({ success: true, data: { checkIns: result.items, pagination: result.pagination } });
    }
    catch (error) { next(error); }
}
async function update(req, res, next) {
    try { res.status(200).json({ success: true, data: { checkIn: await service.update(req.params.id, req.validatedBody, req.auth) } }); }
    catch (error) { next(error); }
}
module.exports = { create, listMine, update };
