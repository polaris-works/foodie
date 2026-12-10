---
name: prototype-first
description: Use when changing anything the Foodie PWA shows or does — a section, sheet, control, layout, state, colour, or wording — including when the request names a file under src/ui/, styles.css or index.html, or sounds too small to be worth prototyping. Not for a change that leaves every screen looking the same (semantics, ARIA, accessible names that are not visible text). The change is designed in the static page prototype/<page>.html first, approved by the user on its screenshot, recorded as a drift entry, and only then ported to the app.
---

# Prototype First

`prototype/<page>.html` is the design source of a screen; the app (`index.html`, `styles.css`, `src/ui/`) is its
implementation. A change is designed in the static page, seen in a browser, approved by your human partner, written
down in `docs/prototype-drift.md`, and only then ported to the app.

```sh
npm run prototype     # http://localhost:4881/ - run it in the background; it live-reloads on every save
```

| Prototype page | App code it is the design of |
|---|---|
| `prototype/explore.html`, `explore--*.html` | `index.html#explore`, `src/ui/explore.js`, `place.js`, `filters.js`, `position.js` |
| `prototype/roulette.html` | `index.html#roulette`, `src/ui/roulette.js` |
| `prototype/settings.html` | `index.html#settings`, `src/ui/settings.js`, `account.js`, `install.js`, `update.js` |
| `prototype/css/styles.css` | `styles.css` |
| `prototype/app.js`, `mock.js`, `i18n.js` | nothing: mock behaviour, the mockup panel, the language swap |

**The header, the nav and the sheets are copied into every page.** A change to one goes into each page, in the same
commit.

**The design system is not the prototype's.** `vendor/design-system/` comes from `pwa-design-system` (DSV-4). A
change of a shared part is designed there; here it only shows through `npm run ds`.

**Out of scope:** code that no screen reflects (state operations of `src/*.js`, storage, `sw.js`, the account API).
The moment a screen changes, this skill applies again.

**Also out of scope: a change that no one sees.** The element or role of a part, ARIA attributes, an accessible name
that is not visible text, focus order. Make it in the app directly, with no page change and no drift entry. The
condition is a screenshot at each affected width that shows no difference from before.

`DESIGN.md` (Stitch "Social Food Roulette PWA") is the target look. It is a source of ideas for a change, never a
shortcut past the phases: a Stitch idea is designed into a page and approved like any other change.

## The Iron Law

**No change to what the app shows without an approved prototype change and a drift entry first.**

Already edited `src/ui/`, `styles.css` or `index.html` for a visible change? Revert it, design it in the page, come
back through the phases. No exceptions: not for a one-line change, not when the request names the file, not "I'll
mirror it into the prototype right after".

## The phases

**Create one todo per phase.**

### 1. Prototype

Edit the page of the screen. No app file is open in this phase. A token, a colour or a spacing change goes into
`prototype/css/styles.css`.

A screen or state with no page yet (a sheet open, an empty list, a result) gets one, captured from the running app:

```sh
npm run serve      # http://localhost:4880/ - set pwa-foodie.offline and pwa-foodie.onboarded to skip sign-in
agent-browser open http://localhost:4880/ && agent-browser wait 1500   # then drive it to the state
agent-browser eval '[...document.body.children].filter(e=>e.tagName!=="SCRIPT").map(e=>e.outerHTML).join("\n")' | node prototype/page.mjs <page> "<title>"
```

Capture with the app in English. Commit the new page on its own (`Add the <page> prototype page`) before you change
it, so the design diff shows only the change. Name a state page after its section: `explore--filters.html`,
`roulette--empty.html`. Sample data is invented: never a real name, email or place list.

### 2. Validate

Open `http://localhost:4881/<page>.html` with agent-browser. Check the four width classes with the mockup panel
(phone 390, foldable 700, tablet 900, desktop 1440), the light theme, and `es` (the source wording) besides `en`.
Take a screenshot of each one the change affects, and read the console. Validated means: the flow works, the console
has no errors, and the screenshots show what you intended.

Before you ask for approval:

- Write new text in English on the page. The console lists each text with no entry in `src/locales/es.js`; those are
  the keys the port adds.
- Settle every open question (wording, where a value lives, what a state shows) that can change the page, then
  redraw it. Never ask for approval in the same question as such a question.
- Draw every state the change needs and ask once for all of them.

**Then STOP and show your human partner the screenshots: one `AskUserQuestion` that names the full local URL. Their
yes is the gate.** Silence is not a yes; a yes to an earlier iteration is not a yes to this one. No yes → iterate on
the page and validate again.

### 3. Drift

Append one entry to `docs/prototype-drift.md` with the template below. Commit the page change and the entry together.

### 4. Port

Right after the drift commit, port each entry to the app, following `.claude/conventions/WORKFLOW.md`:

- Text goes into every catalog of `src/locales/`, `es.js` first; no text for the user in `src/ui/` or `index.html`.
- A change of behaviour changes its rule in `docs/spec/` in the same commit (the pre-commit hook checks it).
- A user-visible change adds a bullet under `Unreleased` in every `release-notes/<lang>.md`.
- Port CSS from `prototype/css/styles.css` to `styles.css` rule for rule.
- Run `npm test` and report its output; a failing test is reported as failing.
- Take a screenshot of the running app (`npm run serve`) at the same widths and put it beside the approved prototype
  screenshot. Passing tests prove the code runs; only this proves the port matches the design. A mismatch is fixed in
  the port, never by editing the approved page.

### 5. Clear

Delete the entry **in the same commit as its port**. Show both screenshots. When they match, the yes of phase 2
covers the port. When they differ and you cannot fix the port, stop and ask.

## Drift entry template

Every field is required. An entry that cannot fill one is not ready.

```markdown
## <page> · <region> — <what changes, in a few words>

- **Prototype:** <commit sha>, `prototype/<page>.html:<line>` (or `prototype/css/styles.css:<line>`)
- **Live:** `<app file>`
- **What changed:** <the design decision, not the diff: what it does and why>
- **Also needs:** <spec rules, locale keys, tests, a state or storage change — or "nothing">
```

A port blocked on something the app lacks (a stored field such as a photo of a place, a backend for shared lists)
names it in **Also needs** and stays in the file; the rest of the batch still ports.

## Red flags

- An app file that a screen reflects is open and no drift entry names it
- A drift entry without an explicit yes on the latest screenshots
- Editing the approved page to match a port that came out different
- A port commit that leaves its drift entry in place
- Calling a port done without the app screenshot beside the approved one
