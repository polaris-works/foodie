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

## explore · place-list — a photo of the place in the media band

- **Prototype:** the commit that adds this entry, `prototype/css/styles.css:322` (`.place-card-media`)
- **Live:** `src/ui/explore.js` (`card`), `src/ui/place.js` (the place sheet)
- **What changed:** Stitch shows a food photo in the band. The band is drawn so that a photo covers the tint and the
  emoji; with no photo the tint and the emoji stay.
- **Also needs:** blocked — a place has no photo field (PLC-2). Needs a stored `photo` (with size limits for
  offline storage and the account sync), a way to add one in the place sheet, and a page state that shows it.
