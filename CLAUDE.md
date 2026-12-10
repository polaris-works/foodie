# pwa-foodie

Track restaurants and dishes, filter them by price or distance, and spin a roulette to choose
what to eat. Offline Android PWA: plain HTML, CSS and ES modules, no build step and no
dependencies. Built from `pwa-template`. The target design is `DESIGN.md` (Stitch project
"Social Food Roulette PWA", projects/6761532087147787488).

## Commands

```sh
npm test                           # unit tests (node --test)
npm run serve                      # http://localhost:4880
npm run prototype                  # the design prototype, http://localhost:4881
npm run icons                      # write the PNG icons again from icons/source.png
npm run init -- <slug> "<Name>"    # turn a copy into a new app (once)
npm run release                    # bump, commit and tag vX.Y.Z; git push --follow-tags deploys
npm run ds                         # copy the design system again from ../pwa-design-system
```

## Conventions

Read `.claude/conventions/` (loaded at session start): GIT, WRITING, CANONICAL,
WORKFLOW, AUTONOMY, ARCHITECTURE, RELEVANT-FILES.

## UI changes

A change to what the app shows starts in `prototype/` (`npm run prototype`) and is ported to
the app only after the user approves its screenshot. Use the `prototype-first` skill
(`.claude/skills/prototype-first/SKILL.md`). Open entries live in `docs/prototype-drift.md`.

## Changelog and release notes

- `CHANGELOG.md` is the technical record, in English.
- `release-notes/<lang>.md` is what a user reads in the app, one file for each catalog of
  `src/locales/`. A user-visible change adds a bullet under `Unreleased` in every file, in the
  same commit. `npm run release` stops when only some languages have one.
