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

## explore--filters · filter sheet, Distance — one slider with one thumb

- **Prototype:** this commit, `prototype/explore--filters.html:752`, `prototype/css/styles.css` (`filter-range`)
- **Live:** `index.html` (`#filter-distance`), `styles.css`, `src/ui/filters.js`
- **What changed:** the Distance chips become one slider, < 1 km to Any, Any at the right end; the fill runs from the left end to the thumb. The Price slider classes become the shared `filter-range` (with `--stops`), and the slider gets side padding so a long end name fits.
- **Also needs:** PLC-34 and LOC-9 in `docs/spec/` (the read runs on release of the thumb, the sheet stays open), the markup test, release notes. No new locale key: `filter.distance`, `filter.within`, `filter.any`.
