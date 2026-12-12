const mealService = require("../services/meal.service");

async function list(req, res, next) {
    try {
        const result = await mealService.listMeals(req.validatedQuery, req.auth);
        res.status(200).json({ success: true, data: { meals: result.items, pagination: result.pagination } });
    } catch (error) { next(error); }
}

async function get(req, res, next) {
    try {
        const meal = await mealService.getMeal(req.params.id, req.auth);
        res.status(200).json({ success: true, data: { meal } });
    } catch (error) { next(error); }
}

async function create(req, res, next) {
    try {
        const meal = await mealService.createMeal(req.validatedBody, req.auth);
        res.status(201).json({ success: true, data: { meal } });
    } catch (error) { next(error); }
}

async function update(req, res, next) {
    try {
        const meal = await mealService.updateMeal(req.params.id, req.validatedBody, req.auth);
        res.status(200).json({ success: true, data: { meal } });
    } catch (error) { next(error); }
}

async function remove(req, res, next) {
    try {
        const meal = await mealService.deleteMeal(req.params.id, req.auth);
        res.status(200).json({ success: true, data: { meal } });
    } catch (error) { next(error); }
}

module.exports = { list, get, create, update, remove };
