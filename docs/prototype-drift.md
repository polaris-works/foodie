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

## explore · add button — an icon centered in the button

- **Prototype:** this commit, `prototype/explore.html:393`, `prototype/css/styles.css:1639`, `icons.svg` (symbol `plus`)
- **Live:** `index.html`, `styles.css`
- **What changed:** the add button draws the `plus` icon of the sprite instead of the text `+`. A text glyph sits on the font baseline, so the `+` showed 24px from the top of the button and 15px from the bottom. The icon is a block with auto margins, 16px from each side at every width.
- **Also needs:** nothing
