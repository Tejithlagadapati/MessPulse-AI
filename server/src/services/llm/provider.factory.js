const { providerError } = require("./errors");

function getProvider() {
    const providerName = (process.env.LLM_PROVIDER || "groq").trim().toLowerCase();
    if (providerName === "groq") return require("./groq.provider");
    throw providerError("AI_PROVIDER_UNAVAILABLE");
}

module.exports = { getProvider };
