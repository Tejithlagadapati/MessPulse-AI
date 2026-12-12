const service = require("../services/kitchen.service");

async function create(req, res, next) {
    try { res.status(201).json({ success: true, data: { record: await service.create(req.validatedBody, req.auth) } }); }
    catch (error) { next(error); }
}
async function list(req, res, next) {
    try {
        const result = await service.list(req.validatedQuery, req.auth);
        res.status(200).json({ success: true, data: { records: result.items, pagination: result.pagination } });
    }
    catch (error) { next(error); }
}
async function get(req, res, next) {
    try { res.status(200).json({ success: true, data: { record: await service.get(req.params.id, req.auth) } }); }
    catch (error) { next(error); }
}
async function update(req, res, next) {
    try { res.status(200).json({ success: true, data: { record: await service.update(req.params.id, req.validatedBody, req.auth) } }); }
    catch (error) { next(error); }
}
async function dashboard(req, res, next) {
    try { res.status(200).json({ success: true, data: await service.dashboard(req.validatedQuery, req.auth) }); }
    catch (error) { next(error); }
}
module.exports = { create, list, get, update, dashboard };
