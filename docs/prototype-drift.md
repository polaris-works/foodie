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

## settings · Modules — remove the Roulette switch

- **Prototype:** this commit, `prototype/settings.html:478` (the group is gone from every page)
- **Live:** `index.html#settings`, `src/ui/settings.js`, `src/ui/nav.js`, `src/ui/explore.js`, `src/modules.js`
- **What changed:** Settings no longer has a Modules group. Roulette is the only module, so the app drops the
  module feature: Roulette and the "Can't decide?" card always show.
- **Also needs:** remove MOD-1..3 from `docs/spec/05-layout.md`, `MODULES_KEY` (the stored key is removed at
  start), `settings.modules` from every catalog, `tests/modules.test.js` and the markup test
