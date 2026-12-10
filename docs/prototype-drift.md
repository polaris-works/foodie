# Prototype drift

Where `prototype/` and the app disagree. The prototype is the design source of the app; `index.html`, `styles.css`
and `src/ui/` are its implementation. The loop that fills and empties this file is `.claude/skills/prototype-first`.

An entry is added with its approved prototype change and deleted in the same commit as its port. A non-empty file
means approved design that is not in the app yet.

## Entry format

```markdown
## <page> · <region> — <what changes, in a few words>

- **Prototype:** <commit sha>, `prototype/<page>.html:<line>`
- **Live:** `<app file>`
- **What changed:** <the design decision, not the diff: what it does and why>
- **Also needs:** <spec rules, locale keys, tests, a state or storage change — or "nothing">
```

## Entries

## explore--undo · toast — Undo waits for the user

- **Prototype:** c3b7821, `prototype/explore--undo.html:27`
- **Live:** `src/ui/context.js` (`showToast`, `hideToast`), `index.html` (`#toast`), `styles.css`
- **What changed:** a toast with an action (Undo) has no timer. It shows the text, Undo and a Dismiss icon button, and hides on Undo, on Dismiss or on the next change to the doc. A toast with no action keeps its 3 s timer (UX FORM-11).
- **Also needs:** spec PLC-8 and PLC-31 (no time limit), locale key "Dismiss", a test of the timeout decision, `UNDO_MS` deleted. Port: plan task 12 (C4).

## explore, explore--sheet, explore--dish · forms — inline errors and visible labels

- **Prototype:** 5715271, `prototype/explore--dish.html:645`, `prototype/explore--sheet.html:775`, `prototype/explore.html:31`
- **Live:** `index.html` (search, place and dish sheets, filter sheet), `src/ui/place.js`, `src/ui/filters.js`
- **What changed:** the place and dish forms are `novalidate`; an empty name shows "Enter a name", a bad price "Enter a price like 12.50" and a bad map link "Paste a Google Maps link or a pair like 40.4, -3.7" under the field, with `aria-invalid` and `aria-describedby`. The search, the map link and the max price get a visible `field-label` above the input (UX FORM-2, FORM-3, FORM-4; decision D2).
- **Also needs:** spec in `07-places.md`, locale keys for each label and error, focus on the first invalid field. Port: plan task 13 (C5).

## every page · shell — skip link and not-found view

- **Prototype:** 4ca5e94, `prototype/explore.html:13`, `prototype/not-found.html`
- **Live:** `index.html`, `styles.css`, `src/ui/nav.js`, a new `404.html`
- **What changed:** a "Skip to content" link is the first element of `body`, visible on focus only, and targets `main#main`; it is inert while a sheet is open (3ec4b73). An unknown route shows "Page not found" in the app shell with "Check the address, or go to one of the sections." and a primary "Go to Explore" (UX NAV-13, NAV-8, NAV-9).
- **Also needs:** markup test, locale keys, the `not-found` route of the router (task 9). Port: plan task 11 (C3).

## explore, settings · header and toast — offline ready and offline status

- **Prototype:** 309fb26, `prototype/explore.html:24`, `prototype/settings.html:19`
- **Live:** `src/app.js`, `src/ui/update.js`, `src/ui/sync.js`, `index.html` (`#subtitle`), `styles.css` (`.offline-status`)
- **What changed:** the first start with a service worker shows the toast "Ready to work offline" once, with no action. While offline, the header subtitle reads "Offline · your places are on this device", plus "N changes wait to sync" when signed in (UX PWA-3, PWA-4).
- **Also needs:** spec SW-14 and VER-24, storage flag `pwa-foodie.offline-ready` with its test, locale keys. Port: plan task 14 (C6).

## every page · inputs — field contrast, size and focus ring

- **Prototype:** cdb71e9 and 3ec4b73, `prototype/css/styles.css:24`
- **Live:** `styles.css` (override, decision D1; `vendor/` untouched)
- **What changed:** `--control` is `light-dark(#937f75, #806f65)`, at least 3.6:1 on `--bg` and `--surface`. `.input` text is 16px, its height grows with text spacing, and `:focus-visible` keeps the 2px outline that the design system removes (UX VIS-2, FORM-9, VIS-6, VIS-7).
- **Also needs:** the contrast probe in light and dark. Port: plan task 15 (C7).
