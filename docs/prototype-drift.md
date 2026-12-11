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

## explore--filters · filter sheet, Price — one slider with two thumbs

- **Prototype:** this commit, `prototype/explore--filters.html:737`, `prototype/css/styles.css:263`
- **Live:** `index.html` (`#filter-price`), `styles.css`, `src/ui/filters.js`
- **What changed:** the From and To tier rows become one track over € to €€€€. The left thumb is From, the right thumb is To, the fill marks the range, the value shows above it. A thumb that passes the other one pushes it along. Two range inputs keep native keyboard and labels.
- **Also needs:** PLC-34 in `docs/spec/07-places.md`, the markup test of `#filter-price` in `tests/markup.test.js`, release notes. No new locale key: the thumbs use `filter.from` and `filter.to`, the value uses `tier.<n>` and `filter.tiers`.
