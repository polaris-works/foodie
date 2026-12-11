# Sync

The records that carry the places doc between the app and the foodie API. Its files are
`src/records.js`, which the foodie API imports too, `src/sync.js`, `src/ui/sync.js` and
`src/ui/photos.js`; its tests `tests/records.test.js` and `tests/sync.test.js`.

## Records

- **SYN-1** A record is `{ kind, key, data }`. The kinds are `place`, `dish` and `cuisine`, and
  the schema version is 2. `toRecords` splits a place into one `place` record, whose data is the place of
  PLC-2 with no `dishes`, and one `dish` record for each dish, whose data is the dish plus the
  `placeId` of its place. The key of a place is its id; the key of a dish is `<placeId>/<dish id>`, because PLC-3 lets two places hold the same dish id. `toCuisineRecords` gives one `cuisine`
  record for each cooking style of PLC-38, keyed by its id, whose data is the style. A `cuisine`
  record is checked and cleaned as PLC-38 does. `validRecord` checks
  the data as PLC-3 does and cleans it as PLC-5 does; a `dish` record also needs a `placeId`. A
  rejected record names each bad field as `{ field, error }`.
- **SYN-2** The last write of a record wins, in the order of the revision that the server gives
  it. A client never uses its clock to order records. A deleted record stays as a tombstone
  (`deleted: true`), and `fromRecords` skips it. A later record of a key replaces the earlier one
  in its place in the order.
- **SYN-3** `fromRecords` joins the records into the doc of PLC-1: the places and the dishes of
  each place in the order of their first record, and the cooking styles in the order of their
  first record. A record stored with schema version 1 is read as it is. A dish whose place is missing or deleted is not
  shown. A record that `validRecord` rejects is skipped.
- **SYN-13** The foodie API refuses a change whose schema version is above 2 or below the oldest
  version of its kind: 2 for `place` and `cuisine`, 1 for `dish`. The change is `rejected` with
  the field `schemaVersion`. A client of version 1 knows no cooking styles, so its `place` change
  could write over a custom cuisine.

## Sync engine

- **SYN-4** The first approved user that syncs on a device binds it: `pwa-foodie.bound` keeps the
  user id, and every local place and dish goes to the outbox (`bindUser` answers `first`). The
  same user answers `same`. Another user answers `different`: nothing is queued, nothing is sent
  and the device stays bound to the first user.
- **SYN-5** On a bound device each local change of the doc (an operation, an Undo, an Import)
  queues in `pwa-foodie.outbox` one change for each record that differs, with a new `changeId`.
  A removed place or dish is a tombstone, and a removed place tombstones its dishes. A device
  that is not bound queues nothing. A doc that the sync brings queues nothing.
- **SYN-6** A sync pushes the outbox, at most 500 changes in one request. A `place` or `dish` change that
  names a photo still waiting for its upload (SYN-12) is not sent and stays in the outbox. An `applied` or
  `duplicate` change leaves the outbox; a `rejected` one leaves it for `pwa-foodie.rejected`,
  with its fields. Any other change, and a change queued during the request, stays.
- **SYN-7** A sync then pulls every page after the cursor `pwa-foodie.since`. The new doc is the
  join (SYN-3) of the local records, the pulled records and the changes still in the outbox, in
  that order: a local change that is not sent yet wins over a pulled record. The cursor moves only
  when the whole sync succeeds.
- **SYN-8** A request that gets 401 refreshes the session once (ACC-6) and is sent again. A refused
  refresh ends the session and keeps the outbox. A network or server error stops the sync; the
  outbox and the cursor stay, and the next trigger tries again.
- **SYN-9** The app syncs at the start, at the `online` event, when the app comes back in view and
  2 s after the last local change, only online with an approved session on a sync host (ACC-11).
  One sync runs at a time; a trigger during a sync runs one more sync after it.
- **SYN-10** An approved session of another user than the bound one (SYN-4 `different`) opens
  the page **Another account** over the app: `account.switch.title`, `account.switch.text` with
  the email of the session, **Replace the places** (`account.switch.replace`) and **Cancel and log
  out** (`account.switch.cancel`). Nothing syncs while it is open. **Replace the places**
  (`rebindUser`) deletes the local doc, the outbox, the cursor, the refused changes and the time
  of the last sync, binds the device to the new user and syncs, which pulls every record of the
  account. **Cancel and log out** logs out as ACC-8; the places and the binding stay.
- **SYN-11** With a session, the group Account of Settings shows, under the email, **Last sync**
  (`sync.last`, the time of the last sync that succeeded, `pwa-foodie.syncedAt`, as a relative
  time), **Changes waiting to sync** (`sync.waiting`, the count of the outbox) and **Changes the
  server refused** (`sync.refused`, the count of `pwa-foodie.rejected`, in the colour of danger).
  Last sync shows once a sync has succeeded; a count row shows only when its count is not 0.
- **SYN-12** Before the push, a sync sends each photo of the store `uploads` with
  `PUT /v1/photos/<id>`; an upload that succeeds, or that the API refuses (413, 415, 422), leaves
  the store; a 401, a server or a network error keeps it for the next sync. After the pull, it
  fetches with `GET /v1/photos/<id>` each photo that the doc names and the device lacks. A photo
  that is missing shows the emoji (PLC-21) until it comes. A photo on the device shows offline.
