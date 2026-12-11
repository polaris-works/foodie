# Changelog

User-visible changes, newest first.

## Unreleased

No change.

## 0.7.2 - 2026-12-11

- `icons/source.png` is a spinach leaf; `npm run icons` wrote `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` and `logo.png` from it.

## 0.7.1 - 2026-12-11

- `#fab` hides while a place detail is open, at every width (PLC-23).

## 0.7.0 - 2026-12-11

- The place detail is redesigned (PLC-21, PLC-24, PLC-30): a 16:9 hero band (`place-hero`) with the
  name on a scrim replaces the tile head, `place-stats` shows one tile per fact, Route and the icon
  buttons heart, Edit and Delete share `place-actions`, the note is a card (`place-note`), and Add
  dish is an icon button. `icons.svg` gains `edit` and `note`.

## 0.6.0 - 2026-12-11

- A dish has a `photo` (PLC-2, PLC-13, PLC-41): the dish sheet has the photo field of the place
  sheet (`#dish-photo-*`; the field code of `src/ui/place.js` now serves both sheets), a dish row
  starts with a thumbnail (`dish-row-photo`), and the Dishes result of the roulette shows it in its
  tile (RUL-14). `photoIds` names dish photos, a dish change that names an unuploaded photo stays
  in the outbox (SYN-6), and the API marks and keeps photos that dish records name.

## 0.5.0 - 2026-12-11

- The Distance part of the filter sheet is one slider (`#filter-km`, stops 1, 2, 5, 10 km and Any) in
  place of its chips. The position read runs on `change`, and the sheet stays open (LOC-9). The
  slider classes are now `filter-range`, shared with Price, with `--stops`.
- The Price part of the filter sheet is one slider with two thumbs (`#filter-from`, `#filter-to`, two
  `type="range"` inputs over tiers 1 to 4) in place of the From and To tier-pickers. `filters.tiers`
  is unchanged (PLC-34).
- The add button (`.fab`) draws the `plus` icon of `icons.svg` as a block with auto margins, in place
  of the text `+`, which sat on the font baseline: 24px from the top, 15px from the bottom.

## 0.4.2 - 2026-12-11

- A close of the walkthrough shows Explore (ONB-3): `closeOnboarding` calls `go` to `#/explore`, which
  focuses the heading; on Explore already it focuses `#title`. Before, a walkthrough opened from Settings
  closed back to Settings with the focus on `#show-onboarding`.

## 0.4.1 - 2026-12-11

- Update survives a removed file (SW-9): `fill` in `sw.js` downloads the whole list before it stores any
  file, skips and drops a file that answers 404, and fails on any other error. The `cache.addAll` of 0.3.0
  failed on the three modules that 0.4.0 removed, so **Update** showed `error.updateFailed`.

## 0.4.0 - 2026-12-11

- Sample places (ONB-4, ONB-5, ONB-6): the walkthrough gets a fourth page, `sample`, whose switch adds 8
  sample places (`SAMPLE` in `src/onboarding.js`, ids `sample-<key>`, names from `sample.*` in each catalog)
  when **Start** closes it on a doc with no places. Settings > Help shows **Delete the sample places** while one
  exists, with Undo. The switch is at most `--switch-max` wide.
- No module switches (MOD-1, MOD-2): Settings loses its Modules group, and `src/modules.js`, `src/particles.js`
  and `src/ui/dust.js` go. The navigation always shows `SECTIONS`, and the "Can't decide?" card no longer
  checks a module. The start removes `pwa-foodie.modules` (`dropModules`), so a Roulette that was off shows again.

## 0.3.0 - 2026-12-11

- Toast order and Back on a layer that stays (LYR-1): `#toast` follows `main` in `index.html`, so Tab reaches
  Undo after the content. Back on an account screen that must stay calls `history.forward()` instead of
  `pushState` inside popstate, so it adds no entry.
- Offline notices (SW-14, SW-15, SW-16): the first worker to take control of a profile shows `toast.offlineReady`
  once (`takeOfflineReady`, key `pwa-foodie.offline-ready`). Offline, `#subtitle` shows `status.offline` and,
  signed in, `status.waiting` (`offline-status`). `navigator.storage.persist()` moves from the start to the
  first new place saved.
- Inline form errors (PLC-25, PLC-28, PLC-30, PLC-35): the place and dish forms are `novalidate`; a name,
  price, map link or max price error shows in `#<field>-error` under its field with `aria-invalid`
  (`fieldError` in `src/ui/context.js`), and the first invalid field takes the focus. The search, the map link
  and the max price have a visible `field-label` (`explore.searchLabel`, `location.link`). Error texts of
  `error.nameRequired`, `error.dishNameRequired`, `error.priceInvalid` and `error.locationInvalid` are new.
- Undo waits for the user (PLC-8): `src/toast.js` (`toastTimeout`) gives a toast with Undo or an action no
  timer, and `#toast-close` (`toast.dismiss`) hides it. `apply` hides the toast before a change, so an old Undo
  never applies over a newer doc. `UNDO_MS` is gone.
- Skip link and 404 (NAV-6): `a.skip-link` (`app.skip`) is the first element of `body` and focuses
  `main#main` without touching the hash. `404.html` sends an unknown path on GitHub Pages to `#/not-found`.
- Modal layers (LYR-1): `src/ui/layer.js` (`openLayer`, `closeLayer`) for the place, dish, filter and style
  sheets, What's new and the account screens. The rest of the page is `inert`, Tab wraps inside the layer, Escape
  and Back close the top layer (an entry `{ sheet: true }` per open layer), and the focus goes back to the
  trigger or `#title`. The sheet branches of the `keydown` of `src/app.js` are gone.
- Hash router (NAV-3 to NAV-5): `src/router.js` (`parseRoute`, `formatRoute`, `routeFor`); `src/ui/nav.js`
  `go` pushes or replaces the entry, popstate renders from the hash, a deep link keeps `#/explore` under it.
  Nav items are `<a href="#/…">`; `document.title` follows the route; focus moves to `#title` or the closed
  place card. The `not-found` view (`notFound.*` keys).
- Cooking styles in Settings (SET-1, SET-3): the group lists the styles inline, with the hint `cuisine.empty`
  when there is none, and Add. The style sheet (`cuisine-sheet` in `index.html`, `src/ui/settings.js`) has the name,
  a grid of 45 food emoji and a free emoji field; PLC-39 errors show under their field. Delete has Undo for 5 s.
- Grouped cuisine pickers (PLC-25, PLC-34): `cuisineSections` and `isOrphan` in `src/cuisines.js`. The place
  sheet select has one `<optgroup>` per group (My styles first) and a hidden option that keeps an orphan id; the
  Cuisine part of the filter sheet has one headed cluster per group. Keys `cuisine.group.*`.
- Photos of places (PLC-21, PLC-25, PLC-27, PLC-37, SYN-6, SYN-10 to SYN-12): `src/photos.js` (photo id,
  API path, the photos of a doc), `src/ui/photos.js` (shrink to 1280 px and 300 KB, WebP then JPEG;
  IndexedDB `pwa-foodie-photos` with stores `photos` and `uploads`; `PUT`/`GET /v1/photos/<id>`). A place
  change that names a photo not uploaded yet waits in the outbox. The card band and the detail tile show
  the photo; the place sheet has the photo field. Settings › Account shows Last sync
  (`pwa-foodie.syncedAt`), the waiting and the refused counts. A sign-in of another user on a bound device
  opens Another account (`rebindUser` replaces the places, or log out). Import while signed in merges
  (`mergePlaces`) and queues no tombstone. Delete all data deletes the photos too.
- Places and dishes sync with the foodie API (SYN-4 to SYN-9): `src/sync.js` keeps an outbox of
  record changes, the pull cursor and the user the device is bound to; it pushes, pulls every page
  and joins the records, with one refresh on a 401. `commit` of `ui/context.js` queues each local
  change; `src/ui/sync.js` syncs at start, `online`, back in view and 2 s after a change.
- Sign-in goes through bodega instead of PocketBase (ACC-3 to ACC-6, ACC-11): `src/auth.js` replaces
  `src/pocketbase.js` with a Google redirect with PKCE S256, `POST /v1/auth/google/code` with
  `app: "foodie"`, refresh and logout. The session is `{ accessToken, refreshToken, user: { id, email,
  access } }`; a PocketBase session saved before loads as none. `src/config.js` has `SYNC_HOSTS`,
  `canSignIn` and `API_BASE = '/v1'`; on another host Settings shows no Account group.
  `npm run serve` is `scripts/serve.mjs`: static files on 4880, `/v1/auth/*` to `BODEGA_URL`
  (503 without it) and `/v1/*` to `FOODIE_API_URL` (`http://localhost:8090` by default).
- Explore cards follow the Stitch food card (PLC-21, PLC-23): a media band with the cuisine emoji
  on its wheel tint, the distance and area, rating and tier in capsules on it, the heart on the
  band, the star dishes in a tray (`explore.mustOrder`) and a route button for a place with a
  location (`place.routeNamed`). `distanceText` is exported from `src/ui/place.js`. The
  "Can't decide?" banner gets the kicker `explore.decideKicker`, a pill button and a wheel badge
  (PLC-36). The prototype language swap now lists texts hidden by a placeholder-only entry.
- `deploy/` deploys the foodie API: `server/Dockerfile` (`node:22-alpine` by digest),
  `compose.prod.yml` (`foodie-prod-api-1`, 128 MB, networks `edge` and `db`), `deploy.sh`
  (`pg_dump` first, `--dry-run`, `--rollback`), `caddy/foodie.caddy` (`/v1/auth` to bodega, `/v1` to
  the API, the rest to Pages) and `RUNBOOK.md`.
- `server/` holds the foodie API skeleton: `node:http` with `pg` and `jose`, numbered SQL
  migrations (`001_schema.sql`: `records`, `record_revision`, `applied_changes`, `photos`),
  `GET /v1/meta` and problems `{ type, status, code }`. Its tests start a throwaway Postgres in
  Docker. The root `npm test` runs only `tests/*.test.js`.
- `src/records.js` splits a place into sync records and joins them again (SYN-1 to SYN-3). A
  place gains `photo`, `null` or a 64-hex SHA-256 (PLC-2).

## 0.2.2 - 2026-11-13

- The app moves to `https://spinach.polarisworks.duckdns.org/` and calls the API at
  `https://api.polarisworks.duckdns.org` (`PRODUCTION_API`, ACC-3). pwa-server serves the legacy
  `spinach.artisandevs.duckdns.org` in parallel, with no redirect, and its migration 18 moves
  `apps.url`.

## 0.2.0 - 2026-11-09

- Spinach replaces the notes demo with places, dishes, filters and the roulette. Pure modules `src/places.js`, `src/dishes.js`, `src/geo.js`, `src/filters.js`, `src/roulette.js` and `src/cuisines.js`; the spec documents `07-places.md` (PLC, LOC) and `09-roulette.md` (RUL) replace `07-notes.md`. The doc is `pwa-foodie.places`; Export and Import carry it. Sections are `explore`, `roulette` and `settings`; `roulette` is the one module (NAV-1, MOD-1). The drag module (`src/ui/drag.js`, `src/reorder.js`) is gone.
- Explore (PLC-20 to PLC-27): `src/ui/explore.js` (cards, search through `visiblePlaces`, empty state, swipe to delete) and `src/ui/place.js` (detail in the `pane`, the place sheet, favourite, delete with Undo, `openPlace`). New icons `compass`, `wheel`, `heart`, `star`; tile tokens `--tile-1` to `--tile-4`.
- Dishes and the location of a place (PLC-24, PLC-28 to PLC-31, LOC-7, LOC-8): the detail lists the dishes with rating and note and edits them in `#dish-sheet` (`addDish`, `editDish`, `deleteDish` with Undo, the price read by `parsePrice`); the place sheet has a location field (Use my position, a pasted map link read by `parseLocation`, Clear) and the detail a **Route** link (`routeUrl`, new tab) and the distance from a fresh fix. New `src/ui/position.js` (`readPosition`, `currentFix`, `silentFix`; the fix lives in `ui/context.js`, `setFix`). `ui.sheet` names the open sheet (`place`, `dish`, `filter` or null), so Escape closes it. `src/ui/motion.js` `collapse` closes a deleted card or dish row. New icons `route` and `pin`.
- Filter chips and distance (PLC-20, PLC-21, PLC-32 to PLC-36, LOC-9, LOC-10): new `src/ui/filters.js` (`renderChips(container, { mode })` with Price, Distance, Favourites, Cuisine and, in `dishes` mode, Max price; `#filter-sheet`). The filters live in `ui/context.js` (`filters`, `setFilters`, saved under `pwa-foodie.filters`). A distance pick reads the position; a failure shows on the chip, a saved distance with no fix waits and filters nothing. Explore and the Roulette call `silentFix` when they come into view; Explore shows the distance on the cards and sorts nearest first. The "Can't decide?" card goes to Roulette and hides with the module off. A horizontal drag on the chip row does not change the section.
- The Roulette section (RUL-10 to RUL-15): `src/ui/roulette.js` (`bind`, `renderRoulette`). A **Places** / **Dishes** switch (`ui.mode`), the shared filter chips, and a wheel of up to 12 segments drawn as a CSS conic gradient with a label and an emoji on each segment, "12 of N" above it. **Spin**, the hub of the wheel, turns the disc to the winner of `drawWheel` by `landingAngle` over `SPIN_MS` (`ui.spinning` disables the controls); reduced motion shows the result at once. The result card has **Let's go** (`routeUrl`, disabled with no location), **Open** (`openPlace`) and **Spin again** (`exclude: ui.lastWinner`); a change of mode or filters clears the last winner. From 840px the switch and the chips are centred over the wheel. 0 candidates show an empty state that goes to Explore, 1 shows the result at once. Tokens `--on-wheel-1` to `--on-wheel-4` keep the segment text at 4.5:1 or more, plus `--wheel-size`, `--roulette-max` and `--spin-ease`.
- The Warm Gourmet look of `DESIGN.md` (DSV-5): cream, paprika and basil tokens with a light and a dark value each, `--wheel-1` to `--wheel-4`, 24px cards, capsule buttons and the font Plus Jakarta Sans, self-hosted in `fonts/` (SIL OFL) and cached in `SHELL`. `--primary` is the dark paprika `#b33f00`, so white text on it reaches 5.8:1.
- The walkthrough has three pages (ONB-2): `places`, `filters` and `roulette`, each with a new drawing; the `welcome` and `offline` pages of the template go.

## 0.1.1 - 2026-11-09

- First release, from pwa-template 0.1.4: offline shell, install, update toast, What's new, Google or offline account, English and Spanish, light and dark themes, Delete all data. The notes demo stands in for the restaurants, dishes and roulette. The release notes start with this version; the template's 0.1.2 to 0.1.4 entries, which this app never shipped, go. `DESIGN.md` holds the design system of the Stitch project "Social Food Roulette PWA" (projects/6761532087147787488), the target design.
- The app runs on `https://spinach.artisandevs.duckdns.org/`, proxied by pwa-server from the Pages site, as Bodega and Attire do, and calls the server at `https://api.artisandevs.duckdns.org` (`PRODUCTION_API`, ACC-3).
