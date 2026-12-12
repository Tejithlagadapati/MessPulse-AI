const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const Hostel = require("../src/models/Hostel");
const app = require("../src/app");

let server;
let base;
let mode = "normal";
const records = [
    { _id: "64b000000000000000000001", name: "Maple House", status: "ACTIVE", location: "North campus" },
    { _id: "64b000000000000000000002", name: "Cedar House", status: "ACTIVE", location: "South campus" },
    { _id: "64b000000000000000000003", name: "Old House", status: "INACTIVE", location: "West campus" }
];

before(async () => {
    Hostel.countDocuments = async (filter) => mode === "empty" ? 0 : records.filter((hostel) => hostel.status === filter.status).length;
    Hostel.find = (filter) => {
        let fields;
        let sortOrder;
        let skip = 0;
        let limit = Infinity;
        const query = {
            select(selection) { fields = selection; return this; },
            sort(order) { sortOrder = order; return this; },
            skip(value) { skip = value; return this; },
            limit(value) { limit = value; return this; },
            lean() {
                if (mode === "database-error") return Promise.reject(new Error("database private detail"));
                assert.deepEqual(filter, { status: "ACTIVE" });
                assert.equal(fields, "_id name");
                assert.deepEqual(sortOrder, { name: 1, _id: 1 });
                const active = records.filter((hostel) => hostel.status === filter.status);
                if (mode === "empty") return Promise.resolve([]);
                return Promise.resolve(active.sort((a, b) => a.name.localeCompare(b.name)).slice(skip, skip + limit).map(({ _id, name }) => ({ _id, name })));
            }
        };
        return query;
    };
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => { await new Promise((resolve) => server.close(resolve)); });

async function request() {
    const response = await fetch(`${base}/api/hostels`);
    return { status: response.status, json: await response.json() };
}

test("public list returns only active hostel IDs and names in the API envelope", async () => {
    mode = "normal";
    const result = await request();
    assert.equal(result.status, 200);
    assert.deepEqual(result.json, {
        success: true,
        data: { hostels: [
            { _id: "64b000000000000000000002", name: "Cedar House" },
            { _id: "64b000000000000000000001", name: "Maple House" }
        ], pagination: { page: 1, limit: 20, totalItems: 2, totalPages: 1 } }
    });
    assert.equal(JSON.stringify(result.json).includes("location"), false);
});

test("empty active-hostel collection returns an empty list", async () => {
    mode = "empty";
    const result = await request();
    assert.equal(result.status, 200);
    assert.deepEqual(result.json, { success: true, data: { hostels: [], pagination: { page: 1, limit: 20, totalItems: 0, totalPages: 0 } } });
});

test("database errors return a generic server error without database details", async () => {
    mode = "database-error";
    const originalConsoleError = console.error;
    console.error = () => {};
    try {
        const result = await request();
        assert.equal(result.status, 500);
        assert.deepEqual(result.json, { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } });
        assert.equal(JSON.stringify(result.json).includes("database private detail"), false);
    } finally {
        console.error = originalConsoleError;
        mode = "normal";
    }
});
