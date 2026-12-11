# Prototype

Static HTML design of the app, to iterate on the design without its data or its account.
One page per section and state: `explore.html`, `explore--place.html`, `explore--sheet.html`, `explore--filters.html`, `explore--onboarding.html`, `roulette.html`, `roulette--dish.html`,
`settings.html`, `settings--account.html`, `settings--switch.html`, and `not-found.html` (the view of an unknown address).

```sh
npm run prototype     # http://localhost:4881/ - live reload on every save
```

- `css/styles.css` is a copy of `styles.css` taken on 2026-12-10. Change the design here, not in `styles.css`.
- The design system, fonts, icons and catalogs are not copied: `serve.mjs` serves `vendor/`, `fonts/`, `icons.svg`
  and `src/locales/` (as `i18n/`) from the app. A change of a shared part is still made in `pwa-design-system`.
- `app.js` mocks just enough behaviour to click through: the nav, opening a place, the sheets, the filter chips. A
  sheet the app fills only when it opens (filters, place, dish) is an empty shell here: capture its open state as a page
  of its own (`explore--filters.html`) before you design it.
- `mock.js` is the mockup panel (bottom left): theme, hand, language, and a frame at the size of each width class
  (390, 700, 900, 1440).
- `i18n.js` shows a page in Spanish: the pages are written in English, and each text is swapped for its entry in
  `src/locales/es.js`. Text with no entry stays English and is listed in the console, so a new wording shows which keys
  its port needs.

The pages were seeded from the DOM of the running app (`npm run serve`); `page.mjs` captures a new page or state.
Every UI change follows `.claude/skills/prototype-first`: design here, approval on the screenshot, a drift entry in
`docs/prototype-drift.md`, then the port to the app.
