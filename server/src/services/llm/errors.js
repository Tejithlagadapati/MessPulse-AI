const ApiError = require("../../utils/ApiError");

function providerError(code) {
    const errors = {
        AI_PROVIDER_NOT_CONFIGURED: [503, "AI feedback digest provider is not configured"],
        AI_PROVIDER_TIMEOUT: [504, "AI feedback digest provider timed out"],
        AI_PROVIDER_RATE_LIMITED: [429, "AI feedback digest provider is rate limited"],
        AI_PROVIDER_INVALID_RESPONSE: [502, "AI feedback digest provider returned an invalid response"],
        AI_PROVIDER_UNAVAILABLE: [503, "AI feedback digest provider is unavailable"],
        AI_INVALID_DIGEST: [502, "AI feedback digest could not be validated"]
    };
    const [status, message] = errors[code] || errors.AI_PROVIDER_UNAVAILABLE;
    return new ApiError(status, message, code);
}

module.exports = { providerError };
