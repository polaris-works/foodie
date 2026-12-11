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

## explore--dish, explore--place, roulette--dish · dish sheet, dish row, roulette result — a photo for a dish

- **Prototype:** this commit, `prototype/explore--dish.html:634` (field, empty), `prototype/explore--place.html:268` (row thumbnail) and `:731` (field with a photo), `prototype/roulette--dish.html` (`roulette-result-tile`), `prototype/css/styles.css:819` (`dish-row-photo`)
- **Live:** `index.html` (dish sheet), `src/ui/dish.js` or wherever the dish sheet lives, `src/ui/place.js` (dish rows), `src/ui/roulette.js` (result tile), `styles.css`
- **What changed:** a dish gets an optional photo, added in the dish sheet with the same field as the place sheet (dashed tile, then the photo with Replace and Remove), at the top of the sheet. A dish row with a photo starts with a square thumbnail of --tap. In Dishes mode the result tile shows the dish photo over the cuisine emoji; with no photo it stays the emoji.
- **Also needs:** `photo` on a dish in the model and its validation (PLC-2), `editDish` removes it with `photo: null`, `photoIds` collects dish photos, the server `prunePhotos` keeps photos named by dishes, new PLC/RUL rules, no new locale keys (reuses `place.photo*`), release notes
