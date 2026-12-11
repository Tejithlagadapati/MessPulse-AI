const preparationService = require("../services/preparation.service");

async function getRecommendations(req, res, next) {
    try {
        const recommendations = await preparationService.getRecommendations(req.params.mealId, req.auth);
        res.status(200).json({ success: true, data: { recommendations } });
    } catch (error) { next(error); }
}

module.exports = { getRecommendations };
