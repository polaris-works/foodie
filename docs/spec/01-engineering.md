# Engineering

## Modules

| Module | Responsibility | May import |
|---|---|---|
| `src/config.js` | The slug of the app, which `npm run init` rewrites, the hosts that may sign in and the base of the API (ACC-3, ACC-11) | nothing |
| `src/auth.js` | Sign-in through bodega: the Google redirect with PKCE, the code exchange, refresh and logout (ACC-3, ACC-4, ACC-6) | `config`, `session` |
| `src/session.js` | The session on the device, the start route and the return from Google (ACC-1, ACC-4, ACC-5) | `storage` |
| `src/version.js` | Version rules and the update offer rule | nothing |
| `src/whatsnew.js` | The parse of the release notes and the versions that a user has not seen | `version` |
| `src/i18n.js` | The language choice and the translator | `locales/*` |
| `src/router.js` | The route of each address and the fallback of a route that cannot show (NAV-3, NAV-4) | `sections` |
| `src/toast.js` | How long a toast stays: a message 3 seconds, a toast with a button until the user acts (PLC-8) | nothing |
| `src/sections.js` | The order of the sections and the rule of the slide between them | nothing |
| `src/modules.js` | The modules that Settings turns off, and the visible sections | `sections` |
| `src/storage.js` | Load, save, validation hook, export, import, device preferences | `config`, `modules`, `filters` |
| `src/install.js` | The install offer state machine | nothing |
| `src/cuisines.js` | The kinds of food of a place and their emoji (PLC-6) | nothing |
| `src/dishes.js` | Pure dish operations and the price parse (PLC-11 to PLC-14) | `places` |
| `src/filters.js` | The filters of places and dishes, the search, the order and the distance chip (PLC-15 to PLC-19, LOC-9) | `cuisines`, `geo`, `dishes` |
| `src/roulette.js` | The candidates of the wheel, the draw, the landing angle and the colour of a segment (RUL-1 to RUL-9, RUL-11) | `filters`, `cuisines` |
| `src/geo.js` | The location check, the read of a map link, distances and the route link (LOC-1 to LOC-6) | nothing |
| `src/places.js` | Pure place operations, the places doc and its validation, the merge of an import (PLC-1 to PLC-10, PLC-27, PLC-38 to PLC-40) | `config`, `cuisines`, `geo`, `photos` |
| `src/photos.js` | The id of a photo, its path in the foodie API, the photos that a doc names and the size limits (PLC-37) | nothing |
| `src/records.js` | The sync records of places and dishes: the split, the join and the record check (SYN-1 to SYN-3); the foodie API imports it too | `places` |
| `src/sync.js` | The outbox, the bound user, the push, the pull and the join of the sync, the change of user and the sync state (SYN-4 to SYN-8, SYN-10, SYN-11) | `config`, `storage`, `places`, `records`, `auth` |
| `src/swipe.js` | The rule that settles the slide of a row (optional) | nothing |
| `src/particles.js` | The particles of a picture and their place in time (optional) | nothing |
| `src/onboarding.js` | The show rule and the page steps of the walkthrough (optional) | nothing |
| `src/ui/context.js` | The values that the views share, the filters, the toast, `render`, `commit`, which queues a local change (SYN-5), `apply` and `fieldError`, the error line under a field | `places`, `filters`, `storage`, `i18n`, `onboarding`, `sync`, `toast` |
| `src/ui/controls.js` | The icon builder and the side-action button | `ui/context` |
| `src/ui/motion.js` | Row collapse animation: a deleted card or dish closes before it leaves | `ui/context` |
| `src/ui/update.js` | The version line, the check, the refresh and the update toast | `version`, `i18n`, `ui/context` |
| `src/ui/install.js` | The Install button | `install`, `ui/context` |
| `src/ui/nav.js` | The navigation, the routes and their history, the change and the slide of a section | `router`, `sections`, `modules`, `ui/context`, `ui/update`, `ui/dust` |
| `src/ui/explore.js` | The Explore section: the search, the filter chips, the "Can't decide?" card, the cards, the empty state and the add button (PLC-20 to PLC-23, PLC-32, PLC-36, LOC-10) | `cuisines`, `dishes`, `filters`, `geo`, `swipe`, `ui/context`, `ui/controls`, `ui/place`, `ui/filters`, `ui/nav`, `ui/position`, `ui/photos` |
| `src/ui/filters.js` | The filter chips of Explore and the roulette and the filter sheet: price, max price, distance, favourites and cuisine (PLC-32 to PLC-35, LOC-9) | `cuisines`, `filters`, `dishes`, `ds/sheet`, `ui/context`, `ui/controls`, `ui/place`, `ui/position`, `ui/layer` |
| `src/ui/place.js` | The detail of a place, its place sheet with the location, the dish sheet, Route, the favourite and the delete with Undo (PLC-24 to PLC-31) | `cuisines`, `places`, `dishes`, `geo`, `ds/sheet`, `ui/context`, `ui/controls`, `ui/motion`, `ui/nav`, `ui/position`, `ui/photos`, `ui/layer` |
| `src/ui/position.js` | The position of the phone: one read, the fresh fix and the read with no prompt (LOC-7, LOC-8) | `geo`, `ui/context` |
| `src/ui/roulette.js` | The Roulette section: the Places and Dishes switch, the chips, the wheel and its spin, the result card and the empty state (RUL-10 to RUL-15) | `roulette`, `places`, `geo`, `ui/context`, `ui/place`, `ui/filters`, `ui/nav`, `ui/position` |
| `src/ui/settings.js` | Settings, Delete all data (SET-2), the cooking styles (SET-3), and the text of the page in its language | `places`, `cuisines`, `storage`, `i18n`, `modules`, `ds/sheet`, `ui/context`, `ui/update`, `ui/onboarding`, `ui/account`, `ui/photos`, `ui/layer` |
| `src/ui/dust.js` | The dust of a navigation item (optional) | `particles`, `ui/context`, `ui/controls` |
| `src/ui/onboarding.js` | The walkthrough (optional) | `onboarding`, `sections`, `storage`, `ui/context`, `ui/controls` |
| `src/ui/whatsnew.js` | The release notes sheet, its Settings row and the seen version | `whatsnew`, `onboarding`, `i18n`, `storage`, `ds/sheet`, `ui/context`, `ui/layer` |
| `src/ui/account.js` | The account screens, Another account and the group Account of Settings with the sync state (ACC-1 to ACC-11, SYN-10, SYN-11) | `auth`, `session`, `config`, `places`, `sync`, `ui/context`, `ui/layer` |
| `src/ui/sync.js` | The triggers of the sync and the photos of a sync (SYN-9, SYN-12) | `sync`, `photos`, `session`, `config`, `auth`, `ui/context`, `ui/account`, `ui/photos` |
| `src/ui/photos.js` | The photos on the device: the shrink, the IndexedDB store, the upload, the download and the blob URLs (PLC-37, SYN-12) | `config`, `photos`, `ui/context` |
| `src/ui/layer.js` | The modal layers: inert, the focus trap, Escape, Back and the return of the focus (LYR-1) | `ui/context` |
| `src/app.js` | Wires the views, the global keys, the service worker and the update check | all of the above |

## Code rules

- **ENG-1** A state operation is a pure function `(state, …) → { state }`. It never changes its
  input.
- **ENG-2** A rejected operation returns `{ state, error }` with the same state object. Nothing
  throws for a user error. `error` is a message `{ key, params }`.
- **ENG-3** The screen applies an operation, saves, then builds the page again from the state.
- **ENG-4** A module with a side effect takes the object of that effect as a parameter (the
  storage object), so that a test passes a fake.
- **ENG-5** No module imports `src/app.js`. A view of `src/ui/` renders the screen through
  `render` of `src/ui/context.js`.
- **ENG-6** A module of `src/` is imported by its alias, `from '#places'`, never by a relative
  path. Node resolves `#name` through `imports` of `package.json`; the browser resolves it through
  the import map of `index.html`. `tests/aliases.test.js` checks that the two agree. An alias
  `#ds/<name>` names the module `vendor/design-system/<name>.js` (DSV-1).
- **ENG-7** A new id comes from `crypto.randomUUID()`. An operation that creates a record takes
  the id as an optional parameter, for the tests.
- **ENG-8** Every storage key is `<slug>.<name>`, from `keyOf` of `src/storage.js` or `APP_SLUG`
  of `src/config.js`, so two apps of one origin do not share data.
- **ENG-16** The screen code is `src/app.js` and the views of `src/ui/`. A view never imports
  `src/app.js`, a pure module never imports a view, and the imports among the views have no
  cycle. `src/ui/context.js` owns the values that the views share; another module reads them
  through its import and changes them only through a setter. `tests/layers.test.js` checks this.
- **ENG-17** `npm run init -- <slug> "<Name>"` turns a copy of the template into a new app, one
  time: it renames each literal of the template, starts the version at `0.1.0` and the cache at
  `v1`, resets
  `CHANGELOG.md` and deletes `docs/superpowers/`. It changes no file when it fails. It leaves
  `vendor/` as it is (DSV-4).

## Storage keys

The doc keys are in [07-places.md](07-places.md). The device preferences are `pwa-foodie.lang`,
`pwa-foodie.hand`, `pwa-foodie.theme`, `pwa-foodie.modules`, `pwa-foodie.filters` and `pwa-foodie.onboarded`. The account keeps `pwa-foodie.session` (ACC-5) and
`pwa-foodie.offline` (ACC-10), and `pwa-foodie.oauth` in `sessionStorage` for the time of a Google redirect (ACC-4).
The sync keeps `pwa-foodie.bound` (SYN-4), `pwa-foodie.outbox` (SYN-5), `pwa-foodie.rejected` (SYN-6),
`pwa-foodie.since` (SYN-7) and `pwa-foodie.syncedAt` (SYN-11). The photos are in the IndexedDB database
`pwa-foodie-photos` (PLC-37).

## Change guide

| Change | Do |
|---|---|
| A new rule of the domain | An operation in its pure module with its tests, then a control in its view of `src/ui/` |
| A new view | A module of `src/ui/` with a `bind()` that `src/app.js` calls, its alias, its file in `SHELL`, its row in the module table and its name in `UI` of `designs/page.js` |
| A change of the shape of the doc | Its `normalize` function, a new `version` and its migration |
| A new text | A key in each catalog, with the same placeholders |
| A new module of `src/` | Its alias in the import map of `index.html`, and its file in `SHELL` of `sw.js` |
| A new file that the app loads | Its path in `SHELL` of `sw.js` |
| A stored doc that an old module cannot read | A new cache name in `sw.js` (SW-10) |
| A change of behaviour | The rule in this specification, in the same commit |

## Tests

`npm test` runs `node --test tests/*.test.js` (Node 20 or later). The API in `server/` has its own
tests: `cd server && npm test` (Node 22 or later and Docker, for a throwaway Postgres).

| Test file | Covers |
|---|---|
| `tests/cuisines.test.js` | The cuisine list and its texts (PLC-6) |
| `tests/dishes.test.js` | The dish operations and the price parse (PLC-11 to PLC-14) |
| `tests/filters.test.js` | The filters, the search, the order and the distance chip (PLC-15 to PLC-19, LOC-9) |
| `tests/roulette.test.js` | The candidates, the draw, the landing angle and the segment colours (RUL-1 to RUL-9, RUL-11) |
| `tests/geo.test.js` | The location check, the map link read, distances and fixes (LOC-1 to LOC-6) |
| `tests/places.test.js` | The place operations, the validation of the doc and the merge of an import (PLC-1 to PLC-10, PLC-27, PLC-38 to PLC-40) |
| `tests/photos.test.js` | The photo id, its path in the API, the photos of a doc and the size limits (PLC-37) |
| `tests/records.test.js` | The split of a place into records, the join, the record check and the round trip (SYN-1 to SYN-3) |
| `tests/sync.test.js` | The diff of two docs, the bound user, the push, the pull, the refresh, two devices, a place that waits for its photo, the merge import, the change of user and the sync state (SYN-4 to SYN-8, SYN-10, SYN-11) |
| `tests/auth.test.js` | The sign-in hosts, the Google redirect, the code exchange, refresh, logout and the error types (ACC-3, ACC-4, ACC-6, ACC-11) |
| `tests/session.test.js` | The session, the start route, the offline flag, the pending sign-in and the return URL (ACC-1, ACC-4, ACC-5, ACC-10) |
| `tests/storage.test.js` | Load, save, the corrupt copy, export, import and the device preferences |
| `tests/install.test.js` | The install offer states (INS-1) |
| `tests/swipe.test.js` | The settle rule of a row slide |
| `tests/sw.test.js` | The manifest text that the worker puts in place (SW-13) |
| `tests/sections.test.js` | The slide between sections |
| `tests/router.test.js` | The parse, the format and the fallback of a route (NAV-3, NAV-4) |
| `tests/toast.test.js` | How long a toast stays: 3 seconds with no button, no timer with Undo or an action (PLC-8) |
| `tests/modules.test.js` | The visible sections and the switch of a module |
| `tests/particles.test.js` | The particles of a picture and their place in time |
| `tests/onboarding.test.js` | The show rule and the page steps of the walkthrough |
| `tests/version.test.js` | Version rules and the update offer rule |
| `tests/whatsnew.test.js` | The parse of the release notes and the unseen versions |
| `tests/release-notes-files.test.js` | One release-notes file for each language, with the same versions (VER-19) |
| `tests/i18n.test.js` | The language choice, the translator, the parity of the catalogs |
| `tests/markup.test.js` | `index.html` holds no text of its own; the place sheet, the filter sheet, Explore, the Roulette section, the navigation and Modules, the walkthrough, the account markup and the skip link first in `body` |
| `tests/aliases.test.js` | The import map against `package.json`; each `#ds/` alias names a vendored module |
| `tests/layers.test.js` | The layer rules and `SHELL` (ENG-16) |
| `tests/design.test.js` | Each rule of `vendor/design-system/rules.js` over the two stylesheets, `index.html`, `icons.svg`, `src/ui/` and `designs/`, and the parts of `styles.css` (DSV-3) |
| `tests/vendor.test.js` | The copy of the design system: its hashes, its files, its place in `index.html`, `designs/index.html` and `SHELL`, no copied rule in `styles.css` (DSV-1 to DSV-3) |
| `tests/prototype.test.js` | Each page of `prototype/` starts with the skip link to `main`; the not-found page has plain words and a way to Explore |
| `tests/png.test.js` | The PNG encoder and decoder of `scripts/png.mjs`, which `npm run icons` uses |
| `tests/release.test.js` | The release of `scripts/release.mjs`: the bump commit, the tag and the refusals, also a `main` behind `origin` (VER-10 to VER-12) |
| `tests/changelog.test.js` | The release of `CHANGELOG.md` by `scripts/changelog.mjs` (VER-17) |
| `tests/init.test.js` | The arguments of `scripts/init.mjs`, and a run of it in a copy: the new names, no trace of the template, `vendor/` kept as it is, its refusal of a second run (ENG-17) |
| `tests/spec.test.js` | The facts of this specification that the code can prove (ENG-12) |

A unit test uses `node:test` with `node:assert/strict`, one behaviour for each test, and checks
that the input state does not change.

## Checks with no test

- **ENG-9** `src/app.js`, the views of `src/ui/`, `styles.css` and `sw.js` have no unit test. A
  change to one of them is checked in a browser at 360×800, 768×1024 and 1280×800, with
  `npm run serve`. The offline check runs with the server stopped.
- **ENG-10** `.githooks/pre-push` and `.githooks/pre-commit` have no test. They are checked in a
  scratch clone, the first one with a bare remote.
- **ENG-11** A task is done when `npm test` passes and, for a change of the screen or of `sw.js`,
  the browser check ran.

## Upkeep of this specification

- **ENG-12** `tests/spec.test.js` compares the specification with the code: each rule identifier is
  defined one time and each named rule exists; each link has its file and the index lists each
  document; the storage keys and the cache names; the languages; each `error.*` and `toast.*` key
  that a document names; the module table against `src/` and against the imports of each module;
  the test table against `tests/`.
- **ENG-13** `.githooks/pre-commit`, enabled with `npm run hooks`, stops a commit that stages a
  change of the app with no staged change of `docs/spec/`. The app is `src/`, `sw.js`,
  `index.html` and `manifest.webmanifest`. Of the catalogs of `src/locales/`, only `es.js` counts.
- **ENG-14** A commit that changes no rule, such as a refactor, passes with
  `git commit --no-verify`, and its body says that no rule changed.
- **ENG-15** A change of behaviour changes its rule in the same commit as the code. This is part
  of the definition of done.

## Commands

```sh
npm test                          # unit tests
npm run serve                     # http://localhost:4880
npm run icons                     # write the PNG icons again
npm run hooks                     # enable .githooks/ in this clone
npm run release                   # bump the version, commit it and tag it vX.Y.Z
npm run init -- <slug> "<Name>"   # turn a copy of the template into a new app
```
