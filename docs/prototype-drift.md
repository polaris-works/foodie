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

## explore · place-list — a photo of the place in the media band and the tiles

- **Prototype:** the commit that adds this entry, `prototype/explore.html:73`, `prototype/explore--place.html:79` and
  `:218`, `prototype/css/styles.css:348` (`.place-card-photo`, `.place-tile-photo`)
- **Live:** `src/ui/explore.js` (`card`, list tile), `src/ui/place.js` (detail tile)
- **What changed:** a place with a photo shows it over the tint and the emoji of the card band, of the list tile and
  of the detail tile (object-fit cover). With no photo the tint and the emoji stay. The overlay capsules stay on top.
- **Also needs:** the stored `photo` of PLC-2 (Task 3), `photoUrl(id)` from IndexedDB, PLC-21 updated.

## explore · place sheet — the photo field: add, replace, remove

- **Prototype:** the commit that adds this entry, `prototype/explore--place.html:542` (empty),
  `prototype/explore--sheet.html:541` (with a photo), `prototype/css/styles.css:740` (`.photo-add`, `.photo-preview`)
- **Live:** `index.html` (`#place-form`), `src/ui/place.js`
- **What changed:** the first group of the place sheet is Photo. With no photo, a dashed tile "Add a photo · Camera or
  gallery" is the label of a file input (`accept="image/jpeg,image/webp,image/*"`, no `capture`: on Android it would
  block the gallery). With a photo: the photo, then Replace (the same input) and Remove. The photo is shrunk and stored
  when the sheet is saved.
- **Also needs:** locale keys `place.photo`, `place.photoAdd`, `place.photoHint`, `place.photoReplace`,
  `place.photoRemove`, `error.photoTooLarge`; `shrinkPhoto`, `storePhoto`; PLC rule of the field.

## settings · account — the sync state

- **Prototype:** the commit that adds this entry, `prototype/settings--account.html:413`,
  `prototype/css/styles.css:1519` (`.sync-refused`)
- **Live:** `index.html` (`#account-group`), `src/ui/account.js`, `src/ui/sync.js`
- **What changed:** signed in, the Account group shows the email, Last sync (relative time), Changes waiting to sync
  (the outbox) and Changes the server refused (the rejected list, its count in `--danger`). A count row shows only
  when its count is not 0.
- **Also needs:** locale keys `sync.last`, `sync.waiting`, `sync.refused`, a stored time of the last sync; SYN rule.

## settings · auth — another account on a bound device; import while signed in

- **Prototype:** the commit that adds this entry, `prototype/settings--switch.html:885` (`#switch`, in `#auth` of
  every page)
- **Live:** `index.html` (`#auth`), `src/ui/account.js`, `src/ui/settings.js` (import)
- **What changed:** a sign-in of another account than the bound one (SYN-4 `different`) shows the page Another
  account: "The places on this device belong to another account. Replace them with the places of {email}?", with
  Replace the places (primary) and Cancel and log out. Import while signed in keeps the native confirm with the text
  "Add the places of the backup ({places}) to your account? Nothing is deleted." and merges.
- **Also needs:** locale keys `account.switch.title`, `account.switch.text`, `account.switch.replace`,
  `account.switch.cancel`, `import.confirmMerge`; ACC and SYN rules of the switch and of the merge import.
