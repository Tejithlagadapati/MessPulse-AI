const { providerError } = require("./errors");

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

async function generateDigest({ systemPrompt, feedbackData }) {
    const apiKey = process.env.GROQ_API_KEY;
    const model = process.env.LLM_MODEL;
    if (!apiKey || !model) throw providerError("AI_PROVIDER_NOT_CONFIGURED");
    const timeoutValue = Number(process.env.LLM_TIMEOUT_MS || 15000);
    const timeoutMs = Number.isFinite(timeoutValue) && timeoutValue >= 1000 && timeoutValue <= 60000 ? timeoutValue : 15000;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    timeout.unref?.();
    let response;
    try {
        response = await fetch(ENDPOINT, {
            method: "POST",
            headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
                model,
                temperature: 0.1,
                max_completion_tokens: 1800,
                tool_choice: "none",
                response_format: { type: "json_object" },
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: JSON.stringify({ feedback: feedbackData }) }
                ]
            })
        });
    } catch (error) {
        if (error.name === "AbortError" || error.name === "TimeoutError") throw providerError("AI_PROVIDER_TIMEOUT");
        throw providerError("AI_PROVIDER_UNAVAILABLE");
    }
    let payload;
    try {
        if (response.status === 429) throw providerError("AI_PROVIDER_RATE_LIMITED");
        if (response.status === 401 || response.status === 403) throw providerError("AI_PROVIDER_NOT_CONFIGURED");
        if (response.status >= 500) throw providerError("AI_PROVIDER_UNAVAILABLE");
        if (!response.ok) throw providerError("AI_PROVIDER_INVALID_RESPONSE");
        payload = await response.json();
    } catch (error) {
        if (error instanceof Error && error.code?.startsWith("AI_PROVIDER_")) throw error;
        if (error.name === "AbortError" || error.name === "TimeoutError") throw providerError("AI_PROVIDER_TIMEOUT");
        throw providerError("AI_PROVIDER_INVALID_RESPONSE");
    } finally {
        clearTimeout(timeout);
    }
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) throw providerError("AI_PROVIDER_INVALID_RESPONSE");
    return content;
}

module.exports = { generateDigest };
