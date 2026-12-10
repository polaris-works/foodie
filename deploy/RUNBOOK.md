# Foodie API runbook

The foodie API (`server/`) runs on pwa-server as the service `api` of `deploy/compose.prod.yml`, container
`foodie-prod-api-1`, at most 128 MB. The server Caddy serves `spinach.polarisworks.duckdns.org` through
`deploy/caddy/foodie.caddy`: `/v1/auth/*` goes to bodega's API, the rest of `/v1` to the foodie API, and
everything else to the app on GitHub Pages. The legacy `spinach.<legacy domain>` serves the app only.

## Once, on the host

1. The database: in the pwa-server checkout, with two new passwords,
   `FOODIE_OWNER_PASSWORD=... FOODIE_APP_PASSWORD=... bash scripts/db/create-app.sh foodie`.
   It makes the database `foodie`, the role `foodie_owner` (migrations) and the role `foodie_app` (DML only).
2. The env file `/etc/foodie/prod.env`, mode 600, one unquoted `KEY=value` a line:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `postgres://foodie_app:<password>@db:5432/foodie` |
   | `DATABASE_OWNER_URL` | `postgres://foodie_owner:<password>@db:5432/foodie` (also the `pg_dump` of `deploy.sh`) |
   | `BODEGA_JWKS_URL` | `http://bodega-api:8080/v1/auth/jwks` (bodega's API on the network `edge`) |
   | `GOOGLE_CLIENT_ID` | The Google client id of bodega's sign-in; `GET /v1/meta` gives it to the app |

3. The Caddy file: `mkdir -p /etc/caddy/foodie` and a writable `foodie.caddy` in it for the deploy user. The
   pwa-server Caddyfile imports `/etc/caddy/foodie/foodie.caddy` in place of `import app spinach foodie
   polaris-works`, and its compose file mounts `/etc/caddy/foodie` into the Caddy container.
4. The Google console: the OAuth client of bodega lists `https://spinach.polarisworks.duckdns.org` as an
   authorized JavaScript origin and `https://spinach.polarisworks.duckdns.org/` as a redirect URI.

## Deploy

From a clean checkout on the workstation: `DEPLOY_HOST=<ssh name> deploy/deploy.sh`. It builds
`foodie-api:<HEAD>`, loads it on the host, dumps `foodie` to `/var/backups/foodie` (no dump, no deploy),
starts the image, checks `/v1/meta`, then copies `foodie.caddy` in place and reloads Caddy. A failed check
starts the previous image again. `deploy/deploy.sh --dry-run` prints the steps; `--rollback` starts the
previous image. Migrations run forward only: to undo one, `pg_restore` the dump of that deploy.

## Approve a user

A user who signs in to Spinach gets the foodie access `pending`. Approve the user in bodega's database. The
shared db asks for a password: take `DATABASE_OWNER_PASSWORD` of `/etc/bodega/prod.env` (the value may be quoted):

```sh
PGPASSWORD=$(sed -n 's/^DATABASE_OWNER_PASSWORD=//p' /etc/bodega/prod.env | tr -d "\"'") \
  docker exec -it -e PGPASSWORD pwa-server-db-1 psql -h 127.0.0.1 -U bodega_owner -d bodega -v email=user@example.com
```

```sql
update app_access set status = 'approved'
 where app = 'foodie' and user_id = (select id from users where email = :'email');
```

`status = 'revoked'` takes the access away. The change applies when the user's access token is next
refreshed.
