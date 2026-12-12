# MessPulse AI server operations

## Pagination

Collection endpoints accept `page` (default `1`) and `limit` (default `20`, maximum `100`). Responses retain their existing array properties and add `data.pagination` with `page`, `limit`, `totalItems`, and `totalPages`. Page numbers are one-based.

## AI feedback digests and data sharing

The feedback digest sends up to 40 anonymous, email/phone-redacted comment strings, capped at 10,000 UTF-8 bytes, to the server-configured LLM provider for analysis. The provider receives comment text because it is required to identify themes. Student IDs, names, hostel IDs, and email addresses are not included. Configure `LLM_PROVIDER`, `LLM_MODEL`, `GROQ_API_KEY`, and optionally `LLM_TIMEOUT_MS` only in the server environment; never place provider credentials in frontend configuration. The digest API returns a safe configuration error when credentials or model settings are missing.

The initial HTTP adapter targets Groq. Tests mock provider responses and do not make paid calls. Provider rate limits are process-local and must be complemented by a shared gateway limit when the service runs on multiple instances.

## Index review and production migrations

Schema indexes are created automatically outside production. In production, `autoIndex` is disabled so index builds do not block application startup. Apply and verify index changes through a separately scheduled MongoDB migration process before deploying code that depends on them.

Indexes declared by current schemas:

- `User`: unique `email`; `{ hostelId, role }`.
- `Hostel`: unique `name` with English collation strength 2; `{ status, name, _id }`.
- `Meal`: unique `{ hostelId, date, mealType }`; `{ date, status }`; `{ date, hostelId, mealType }`; `{ date, mealType, _id }`.
- `CheckIn`: unique `{ userId, mealId }`; `{ hostelId, mealId }`; `{ mealId, status }`; `{ userId, createdAt, _id }`.
- `Feedback`: unique `{ userId, mealId }`; `{ userId, createdAt, _id }`; `{ hostelId, mealId, createdAt, _id }`.
- `KitchenRecord`: unique `mealId`; `{ hostelId, createdAt, _id }`; `{ createdAt, _id }`.

The prior standalone `{ date, status }` Meal index and `{ hostelId, mealId }` CheckIn index have no matching query in the current service code and were removed from the schema declarations. Existing installations retain those physical indexes until a separately approved index cleanup. The former `{ status }` Hostel, `{ hostelId, createdAt }` KitchenRecord, and `{ hostelId, mealId }` Feedback indexes may also remain after their declarations were replaced by compound indexes.

The B1 case-insensitive hostel uniqueness change requires special migration planning: an existing simple unique `name_1` index can conflict with the new collation index. Check for names that collide under case-insensitive comparison, resolve any collisions, and schedule replacement of that index before relying on the new constraint. No production index migration or index drop has been run. Previously deployed indexes that no longer match a schema declaration are not automatically removed; inspect index usage before separately removing redundant legacy indexes.

## Meal lifecycle

`DELETE /api/meals/:id` is a cancellation operation. Scheduled/open meals become `CANCELLED`, retaining all check-ins, feedback, and kitchen records. Closed meals cannot be cancelled; already-cancelled meals return successfully unchanged. There is no permanent meal deletion endpoint.

## Operations

The server handles `SIGTERM` and `SIGINT` by closing the HTTP listener and disconnecting MongoDB, with a bounded shutdown period. Request/error logs contain request IDs, method, status, and error codes only; request bodies, query contents, student identifiers, provider prompts, and provider responses are not logged. CORS permits the configured `CLIENT_URL` origin, and API responses include basic browser security headers.
