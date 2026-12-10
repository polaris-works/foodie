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

## explore · decide — the banner gets a kicker, a pill button and a wheel badge

- **Prototype:** the commit that adds this entry, `prototype/explore.html:55` and `prototype/css/styles.css:150`
- **Live:** `index.html#explore-decide`, `styles.css`
- **What changed:** the "Can't decide?" card becomes the Stitch "Decisión rápida" banner: a small uppercase kicker
  above the title, a soft glow in the corner, the button as a pill on --surface in --primary (no icon), and a round
  wheel badge at the end as art. The button keeps its action; the badge is not a control.
- **Also needs:** locale key `explore.decideKicker` (es "Decisión rápida") in every catalog; the PLC rule that
  describes the card, if it names its parts; a release-notes bullet.

## explore · place-list — the card gets a media band, the rating on it and a star-dish tray

- **Prototype:** the commit that adds this entry, `prototype/explore.html:64` and `prototype/css/styles.css:322`
- **Live:** `src/ui/explore.js` (`card`), `styles.css`
- **What changed:** the card is now Stitch's food card. A 16:9 band (up to 12rem) on top shows the cuisine emoji on
  its wheel tint; on its bottom edge, dark capsules hold the distance and the area (start), the own rating and the
  tier (end). The heart is a round button on the band. Below: the name, the cuisine alone, and the star dishes in a
  tinted tray under "Must-order dishes". A place with a location gets a round route button at the end of the name
  row. A warm soft shadow replaces the border. Swipe-to-delete stays.
- **Also needs:** locale keys `explore.mustOrder` (es "Platos que debes pedir") and `place.routeNamed`
  (es "Ruta a «{name}»", the route button's name) in every catalog; the PLC rules of the card (its facts move onto
  the band, the route button is new) in `docs/spec/07-places.md`; tests of the card in `tests/`; a release-notes
  bullet.

## explore · place-list — a photo of the place in the media band

- **Prototype:** the commit that adds this entry, `prototype/css/styles.css:322` (`.place-card-media`)
- **Live:** `src/ui/explore.js` (`card`), `src/ui/place.js` (the place sheet)
- **What changed:** Stitch shows a food photo in the band. The band is drawn so that a photo covers the tint and the
  emoji; with no photo the tint and the emoji stay.
- **Also needs:** blocked — a place has no photo field (PLC-2). Needs a stored `photo` (with size limits for
  offline storage and the account sync), a way to add one in the place sheet, and a page state that shows it.
