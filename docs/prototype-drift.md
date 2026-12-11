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

## explore--onboarding · walkthrough — a last page that loads sample places

- **Prototype:** this commit, `prototype/explore--onboarding.html:785`, `prototype/settings.html:494`, `prototype/css/styles.css:1369`
- **Live:** `src/onboarding.js`, `src/ui/onboarding.js`, `src/ui/settings.js`, `index.html`, `styles.css`
- **What changed:** a fourth page, `sample`, ends the walkthrough. Its switch **Add the examples** is on at each open (opt-out); **Start** with it on adds 8 invented places with dishes in the language of the screen, so a new user can try the filters and the roulette at once. The switch shows only while there are no places; otherwise its room stays empty and the page reads **You are ready**. Settings > Help gets **Delete the sample places** while a sample place exists, with an Undo toast. The switch is at most 24rem wide, so its label stays near it on a wide window.
- **Also needs:** ONB rules in `docs/spec/05-layout.md`, sample data with a fixed id prefix, locale keys in `es.js` and `en.js`, tests, release notes
