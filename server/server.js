require("dotenv").config();

const mongoose = require("mongoose");
const app = require("./src/app");
const connectDB = require("./src/config/db");

const PORT = Number(process.env.PORT || 5000);

function validateEnvironment() {
    const missing = ["MONGO_URI", "JWT_SECRET", "CLIENT_URL"].filter((key) => !process.env[key]);
    if (missing.length) throw new Error(`Required environment variables are missing: ${missing.join(", ")}`);
    if (process.env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET must contain at least 32 characters");
    if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error("PORT must be a valid TCP port");
    try {
        const url = new URL(process.env.CLIENT_URL);
        if (!["http:", "https:"].includes(url.protocol) || url.origin !== process.env.CLIENT_URL) throw new Error();
    } catch (_error) {
        throw new Error("CLIENT_URL must be a valid http or https origin");
    }
}

async function startServer() {
    validateEnvironment();
    await connectDB();
    try {
        return await new Promise((resolve, reject) => {
            const server = app.listen(PORT);
            server.once("listening", () => resolve(server));
            server.once("error", reject);
        });
    } catch (error) {
        await mongoose.disconnect();
        throw error;
    }
}

async function shutdown(server, signal, timeoutMs = 10000) {
    if (!server) return;
    console.log(JSON.stringify({ level: "info", event: "shutdown_started", signal }));
    const forceTimer = setTimeout(() => {
        mongoose.disconnect().finally(() => process.exit(1));
    }, timeoutMs);
    let failed = false;
    try { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
    catch (_error) { failed = true; }
    try { await mongoose.disconnect(); }
    catch (_error) { failed = true; }
    clearTimeout(forceTimer);
    if (failed) {
        console.error(JSON.stringify({ level: "error", event: "shutdown_failed" }));
        process.exitCode = 1;
    } else {
        console.log(JSON.stringify({ level: "info", event: "shutdown_completed" }));
    }
}

if (require.main === module) {
    let server;
    startServer().then((startedServer) => {
        server = startedServer;
        console.log(JSON.stringify({ level: "info", event: "server_started", port: PORT, environment: process.env.NODE_ENV || "development" }));
        let stopping = false;
        for (const signal of ["SIGTERM", "SIGINT"]) {
            process.on(signal, () => {
                if (stopping) return;
                stopping = true;
                shutdown(server, signal);
            });
        }
    }).catch((_error) => {
        console.error(JSON.stringify({ level: "error", event: "server_startup_failed" }));
        process.exitCode = 1;
    });
}

module.exports = { startServer, shutdown, validateEnvironment };
