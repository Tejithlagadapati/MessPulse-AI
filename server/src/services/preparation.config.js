const ApiError = require("../utils/ApiError");

const DEFAULT_CURRENT_WEIGHT = 0.6;
const DEFAULT_HISTORICAL_WEIGHT = 0.4;
const DEFAULT_SAFETY_BUFFER = 0.1;

function readRatio(name, fallback, { allowZero = false, max = 1 } = {}) {
    const value = process.env[name] === undefined ? fallback : Number(process.env[name]);
    if (!Number.isFinite(value) || value > max || (allowZero ? value < 0 : value <= 0)) {
        throw new ApiError(500, `${name} must be a valid number between ${allowZero ? 0 : "greater than 0"} and ${max}`, "PREPARATION_CONFIG_ERROR");
    }
    return value;
}

function getPreparationConfig() {
    const currentCheckInWeight = readRatio("PREPARATION_CURRENT_CHECKIN_WEIGHT", DEFAULT_CURRENT_WEIGHT, { allowZero: true });
    const historicalTurnoutWeight = readRatio("PREPARATION_HISTORICAL_TURNOUT_WEIGHT", DEFAULT_HISTORICAL_WEIGHT, { allowZero: true });
    if (currentCheckInWeight + historicalTurnoutWeight === 0) {
        throw new ApiError(500, "At least one preparation recommendation weight must be greater than zero", "PREPARATION_CONFIG_ERROR");
    }
    const safetyBuffer = readRatio("PREPARATION_SAFETY_BUFFER", DEFAULT_SAFETY_BUFFER, { allowZero: true, max: 2 });

    let servingSizesKg = {};
    if (process.env.PREPARATION_SERVING_SIZES_KG) {
        try { servingSizesKg = JSON.parse(process.env.PREPARATION_SERVING_SIZES_KG); }
        catch (_error) { throw new ApiError(500, "PREPARATION_SERVING_SIZES_KG must be valid JSON", "PREPARATION_CONFIG_ERROR"); }
        if (!servingSizesKg || Array.isArray(servingSizesKg) || typeof servingSizesKg !== "object") {
            throw new ApiError(500, "PREPARATION_SERVING_SIZES_KG must be a JSON object", "PREPARATION_CONFIG_ERROR");
        }
        for (const [dish, size] of Object.entries(servingSizesKg)) {
            if (!dish.trim() || !Number.isFinite(size) || size <= 0 || size > 10) {
                throw new ApiError(500, "Each configured serving size must be a positive number no greater than 10 kg", "PREPARATION_CONFIG_ERROR");
            }
        }
    }
    const weightTotal = currentCheckInWeight + historicalTurnoutWeight;
    return {
        weights: {
            currentCheckIns: currentCheckInWeight / weightTotal,
            historicalTurnout: historicalTurnoutWeight / weightTotal
        },
        configuredWeights: { currentCheckIns: currentCheckInWeight, historicalTurnout: historicalTurnoutWeight },
        safetyBuffer,
        servingSizesKg
    };
}

module.exports = { getPreparationConfig };
