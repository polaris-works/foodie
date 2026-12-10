# Account

The account and the approval gate. The identity is bodega's: the app signs in with Google through
bodega's auth, with the app `foodie`, and the operator approves access per app. The app talks to
it with `fetch`, with no SDK, on its own origin under `/v1`. An approved session syncs the places
([10-sync.md](10-sync.md)). The user picks one of two ways in: **Continue with Google**, or **Use offline** with no
account.

## Rules

- **ACC-1** The start routes by the saved session, then by the offline flag (ACC-10): a session
  that is not approved opens **Waiting for approval**; an approved session opens the app; no
  session and the flag opens the app; no session and no flag opens **Sign in**. The route never
  reads the clock.
- **ACC-2** **Another account** (SYN-10) covers the app as these screens do. **Sign in** has the app icon, the title, one line of text, **Continue with
  Google** and **Use offline**. **Waiting for approval** has **Check again** and **Log out**. Both
  cover the whole app, the walkthrough too. **Use offline** closes **Sign in** (ACC-10); with the
  offline flag set, `Escape` closes it too. Else `Escape` does nothing while one is open. An
  error shows below the button: `account.error.google`, `account.error.network` or
  `account.error.tooMany`. A button waits for its request, so a second tap sends nothing.
- **ACC-3** "Approved" is `user.access` = `approved` in the answer of bodega: the status of the
  `app_access` row of the user and the app `foodie` (AUTH-10, AUTH-12). Each sign-in and each refresh
  reads it again. The first sign-in makes a `pending` row; the operator approves it. The API is at
  `/v1` on the origin of the app: `/v1/auth/*` is bodega, the rest is the foodie API.
- **ACC-4** Google sign-in is a redirect with PKCE S256. The app reads `googleClientId` of
  `GET /v1/meta`, keeps the state, the verifier and the return address in `sessionStorage`
  (`pwa-foodie.oauth`), and sends the browser to Google with the URL of the app as the return
  address. On return the app removes `code`, `state` and `error` from the URL at once and keeps each
  other parameter, then posts `code`, `codeVerifier`, `redirectUri` and `app: "foodie"` to
  `POST /v1/auth/google/code`. A return with no `code` (a cancel at Google), with no pending sign-in
  or with another `state` sends nothing and shows **Sign in** with `account.error.google`.
- **ACC-5** The session, `{ accessToken, refreshToken, user: { id, email, access } }`, is stored in
  `pwa-foodie.session`. A stored value of another shape (a session of the former account server)
  is no session.
- **ACC-6** At the start when online, and at the `online` event, the app refreshes a saved session
  with `POST /v1/auth/refresh`, which replaces both tokens. An approved session keeps the app open; a
  session that is no longer approved opens **Waiting for approval**; an auth error removes the
  session and opens **Sign in**. A network or server error changes nothing. A logout during the
  request makes the answer save nothing. **Log out** posts the refresh token to
  `POST /v1/auth/logout` and removes the local session without waiting for the answer.
- **ACC-7** **Check again** refreshes the session as ACC-6. A session that is still not approved
  shows the toast `account.waiting.still`.
- **ACC-8** Settings has the group **Account**: with a session, the email, the sync state
  (SYN-11) and **Log out**; with
  none, **Sign in with Google**, which opens **Sign in**. **Log out** removes the session only;
  the places and the preferences stay. It then routes as ACC-1: with the offline flag the app
  stays open, else **Sign in** shows.
- **ACC-9** With no `localStorage` the app shows no account screen and works as before.
- **ACC-10** The offline flag is `pwa-foodie.offline` = `1` in `localStorage`. **Use offline**
  writes it; an approved session that opens the app removes it. A storage that refuses the
  write still opens the app for this start.
- **ACC-11** Sign-in exists only on the hosts of `SYNC_HOSTS`: `spinach.polarisworks.duckdns.org`,
  `localhost` and `127.0.0.1`. On any other host the app starts as **Use offline** and Settings shows
  no group **Account**.

## Set-up outside the app

- The app runs on `https://spinach.polarisworks.duckdns.org/`: Caddy on pwa-server sends `/v1/auth`
  to bodega, `/v1` to the foodie API and the rest to the Pages site
  `https://polaris-works.github.io/foodie/`. The Pages site and the legacy address
  `https://spinach.artisandevs.duckdns.org/` serve the same files, with no sign-in (ACC-11).
- Bodega approves a user with `update app_access set status = 'approved' where app = 'foodie' and
  user_id = '<id>'`.
- The Google OAuth client of bodega has the redirect URIs `https://spinach.polarisworks.duckdns.org/`
  and `http://localhost:8080/` (`npm run serve`).
- `npm run serve` (`scripts/serve.mjs`) serves the app on port 8080 and proxies `/v1/auth/*` to
  `BODEGA_URL` (the `API_PORT` of bodega's `make up`; with none set it answers 503) and `/v1/*` to
  `FOODIE_API_URL` (`http://localhost:8090` by default).
