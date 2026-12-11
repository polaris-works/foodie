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


## explore--place · fab — no + button on the place detail

- **Prototype:** the commit that adds this entry, `prototype/explore--place.html:506`
- **Live:** `src/ui/explore.js`
- **What changed:** the + (Add place) button hides while a place detail is open, at every width. It belongs to the list, and on the detail it covered the dish list. The list keeps it. Back is unchanged: the design system already hides it from 840px.
- **Also needs:** PLC-23 in `docs/spec/07-places.md`, a test, release notes
