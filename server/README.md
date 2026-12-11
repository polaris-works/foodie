# foodie-api

The sync and photo API of Spinach. It stores the places, dishes and photos of each user in the
`foodie` database of pwa-server and serves them under `/v1`. Plain `node:http`, `pg` and `jose`.

## Commands

```sh
npm ci            # install the pinned dependencies
npm start         # migrate as foodie_owner, then listen as foodie_app
npm test          # node:test; starts a throwaway postgres:17-alpine with Docker
```

## Environment

| Variable | Value |
|---|---|
| `DATABASE_URL` | Postgres URL of the `foodie_app` role (DML only) |
| `DATABASE_OWNER_URL` | Postgres URL of the `foodie_owner` role (runs the migrations at start) |
| `BODEGA_JWKS_URL` | Bodega's `/v1/auth/jwks`, for the token check |
| `GOOGLE_CLIENT_ID` | The Google client id that `GET /v1/meta` gives the app |
| `PORT` | Listen port, default `8080` |

## API

- `GET /v1/meta` → `{ googleClientId, version }`; `version` comes from `package.json`.
- The routes below need `Authorization: Bearer <bodega access token>` (aud `foodie`, access `approved`).
- `POST /v1/sync/push` `{ changes: [{ changeId, kind, key, data, deleted, schemaVersion }] }`, at most
  500 → `{ results: [{ changeId, status: applied|duplicate|rejected, revision?, fields? }] }`. Each
  applied change takes the next server revision; the last one wins. A tombstone stores no data.
- `GET /v1/sync/pull?since=<revision>&limit=<1..500>` → `{ records, nextSince, hasMore }`, the
  caller's records after `since`, by revision.
- `PUT /v1/photos/<sha256>` raw JPEG or WebP (by magic bytes), at most 307200 bytes → 201 new,
  200 already stored; 413 `too_large`, 415 `unsupported_type`, 422 `hash_mismatch`.
- `GET /v1/photos/<sha256>` → the bytes, `Cache-Control: private, max-age=31536000, immutable`.
- Once a day the API deletes the photos that no live place or dish names and that nothing named for 30 days.
- An error is `application/problem+json`: `{ type: "urn:foodie:problem:<code>", status, code }`,
  `code` one of `unauthorized`, `access_pending`, `access_revoked`, `bad_request`, `not_found`,
  `too_large`, `unsupported_type`, `hash_mismatch`.
- A JSON body is at most 1 MB (413 `too_large`).

## Migrations

`migrations/NNN_*.sql`, applied once each in order, each in a transaction, recorded in
`schema_migrations`. Forward only: never edit an applied file; add the next number.
