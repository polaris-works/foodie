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

## explore--place · place detail — hero, stats, action bar, note card, icon buttons

- **Prototype:** PENDING, `prototype/explore--place.html:219`, `prototype/css/styles.css:706`
- **Live:** `index.html#place-detail`, `src/ui/place.js`, `styles.css`, `icons.svg`
- **What changed:** The small tile and the text head become a 16:9 photo hero with the name and the cuisine on a scrim (the emoji on the wheel tint with no photo). Under it, one stat tile for each fact the place has: price, rating, distance from a fresh fix, number of dishes. Route stays the main text action; heart, Edit and Delete become icon buttons in the same bar. The note becomes its own card with an accent edge and a "Note" title. Add dish becomes a + icon button. Picked by the user from three variants (hero and stats of A, note of B, action bar of C).
- **Also needs:** the `edit` and `note` icons in `icons.svg` (added with this entry); spec rules of the place detail in `docs/spec/`; `aria-label` from `place.edit` and `dish.add`; no new locale keys (the stat names reuse `filter.price`, `place.rating`, `filter.distance`, `place.dishes`; the note title reuses `place.note`); release notes in every language.
