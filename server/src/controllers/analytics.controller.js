const service = require("../services/analytics.service");

function endpoint(method, queryProperty) {
    return async (req, res, next) => {
        try {
            const data = await service[method](req.validatedQuery, req.auth);
            res.status(200).json({ success: true, data: { [queryProperty]: data } });
        } catch (error) { next(error); }
    };
}

module.exports = {
    participation: endpoint("participation", "participation"),
    meals: endpoint("meals", "meals"),
    hostels: endpoint("hostels", "hostels"),
    kitchen: endpoint("kitchen", "kitchen")
};
