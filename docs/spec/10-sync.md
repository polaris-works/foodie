# Sync

The records that carry the places doc between the app and the foodie API. Its file is
`src/records.js` and its test `tests/records.test.js`. The foodie API imports the same module.

## Records

- **SYN-1** A record is `{ kind, key, data }`. The kinds are `place` and `dish`, and the schema
  version is 1. `toRecords` splits a place into one `place` record, whose data is the place of
  PLC-2 with no `dishes`, and one `dish` record for each dish, whose data is the dish plus the
  `placeId` of its place. The key is the id of the place or of the dish. `validRecord` checks
  the data as PLC-3 does and cleans it as PLC-5 does; a `dish` record also needs a `placeId`. A
  rejected record names each bad field as `{ field, error }`.
- **SYN-2** The last write of a record wins, in the order of the revision that the server gives
  it. A client never uses its clock to order records. A deleted record stays as a tombstone
  (`deleted: true`), and `fromRecords` skips it. A later record of a key replaces the earlier one
  in its place in the order.
- **SYN-3** `fromRecords` joins the records into the doc of PLC-1: the places and the dishes of
  each place in the order of their first record. A dish whose place is missing or deleted is not
  shown. A record that `validRecord` rejects is skipped.
