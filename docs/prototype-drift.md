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

## settings · Cooking styles — the user's own cuisines, inline in Settings

- **Prototype:** the commit that adds this entry, `prototype/settings.html:470` (empty), `prototype/settings--cuisines.html:470`
  (two styles), the sheet at `prototype/settings--cuisines.html:567`, `prototype/css/styles.css:1538` (`cooking-styles`),
  the mock of add, edit, delete and Undo in `prototype/app.js`
- **Live:** `index.html#settings`, `src/ui/settings.js` (or a new `src/ui/cuisines.js`), `styles.css`
- **What changed:** a **Cooking styles** group between Preferences and Modules. It lists the custom styles inline (emoji,
  name, chevron) in creation order, then **Add a cooking style**; with no style, a muted hint row comes first. The design
  doc had one row that opened a list screen: the user approved the inline group instead. A row opens the style sheet
  (**Edit cooking style**, or **New cooking style** from Add): the name field, an emoji grid of 45 food emoji (the pressed
  one is the style's emoji) and a field **Or type any emoji**; the foot has Delete (edit only) and Save. A duplicate
  name shows `error.cuisineExists` under the name field (`input-help danger`, `aria-invalid`) and keeps the sheet open.
  Delete closes the sheet and shows the toast `“{name}” deleted.` with Undo for 5 seconds, as PLC-8 does.
- **Also needs:** locale keys in `es.js` and `en.js`: `settings.cuisines` (Cooking styles), `cuisine.add` (Add a cooking
  style), `cuisine.empty` (Make your own, such as Brunch or Food trucks. They show first when you pick a cuisine.),
  `cuisine.editTitle`, `cuisine.newTitle`, `cuisine.emoji` (Emoji), `cuisine.emojiOther` (Or type any emoji),
  `error.cuisineExists` (You already have a cooking style with that name.), `toast.cuisineDeleted` (`“{name}” deleted.`);
  Name, Close, Delete and Save reuse `place.name`, `place.close`, `place.delete`, `place.save`. Spec: the new PLC rules
  for the styles and their operations, and the Settings rule for the group. Tests of the style operations (Task 3).

## explore--sheet · place sheet — the cuisine select in groups

- **Prototype:** the commit that adds this entry, `prototype/explore--sheet.html:563`
- **Live:** `src/ui/place.js`
- **What changed:** the select has one `<optgroup>` per group, in this order: **My styles** (only when there is one),
  **Cuisines of the world**, **Dishes**, **Diets**, **Breakfast and treats**; then `🍽️ Other` alone, outside any group. A
  place whose style was deleted gets one extra hidden option: its value is the orphan id, its text is `🍽️ Other`, so a
  save without a cuisine change keeps the id.
- **Also needs:** locale keys `cuisine.group.mine`, `cuisine.group.origin`, `cuisine.group.dish`, `cuisine.group.diet`,
  `cuisine.group.moment`, and `cuisine.<id>` for the 30 new built-ins (English names in the page; Spanish names in the
  design doc). Spec: PLC-5 and PLC-6. A test of the group order and the orphan option (Task 6).

## explore--filters · cuisine filter — the chips in headed groups

- **Prototype:** the commit that adds this entry, `prototype/explore--filters.html:676`, `prototype/css/styles.css:270`
  (`filter-groups`, `filter-group-head`)
- **Live:** `src/ui/filters.js`, `styles.css`
- **What changed:** the Cuisine part shows one section per group, each with a small muted heading over its cluster of
  chips, in the order of the select; `🍽️ Other` comes last with no heading. My styles shows only when there is one. The
  chip label counts only cuisines that exist (a `c-…` id with no style is not counted).
- **Also needs:** the same `cuisine.group.*` keys. Spec: the filter rule that names `cleanCuisines` and the orphan ids.
