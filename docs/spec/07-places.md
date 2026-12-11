# Places

The domain of the app: restaurants, the dishes of each, and where they are, and the Explore
section that shows them. Its files are `src/places.js`, `src/dishes.js`, `src/cuisines.js`,
`src/geo.js`, `src/filters.js`, the views `src/ui/explore.js` and `src/ui/place.js`, their tests,
the `cuisine.*`, `explore.*`, `place.*`, `places.count` and `tier.*` keys and the `error.*` keys of
the places in the catalogs, the `dish.*`, `location.*` and `filter.*` keys, `src/photos.js`, `src/ui/photos.js`, the `#explore`
section, the `#place-sheet`, the `#dish-sheet` and the `#filter-sheet` of `index.html`,
`src/ui/position.js` and `src/ui/filters.js`.

## Doc

- **PLC-1** The doc is `{ version: 2, places: [place], cuisines: [style] }`, newest place first and
  oldest style first (PLC-38), stored as JSON under
  `pwa-foodie.places`. A stored doc that is not valid is kept under
  `pwa-foodie.places.corrupt`, and the app starts with no places.
- **PLC-2** A place is `{ id, name, cuisine, area, tier, location, favorite, rating, note, photo,
  dishes, created }`. `location` is `null` or `{ lat, lng }`, `rating` is `null` or an integer
  from 1 to 5, `photo` is `null` or the lowercase hex SHA-256 of a photo (64 characters; any
  other value is `null`), and `created` is an ISO date string. A dish is `{ id, name, price,
  star, rating, note, photo }`, `price` is `null` or integer cents, and `photo` is as for a place.
- **PLC-3** `normalizePlaces` accepts a doc of version 1 or 2 whose places have a non-empty id and a
  name that is not blank, and no place id two times. The dishes of a place have a non-empty id, a
  name that is not blank, a price that is `null` or a whole number of cents of 0 or more, and no
  dish id two times in the place. It trims the texts, drops unknown fields and cleans the other
  values as PLC-5 says. A doc of version 1 becomes version 2 with `cuisines: []`; the `cuisines` of
  version 2 is an array. A style that is not valid (PLC-38) is dropped, and of two styles with the
  same id the first is kept. A new version adds its migration here.

## Operations

- **PLC-4** `addPlace` puts a place first, with no dishes, `favorite` off and `created` set to
  the time of the call. The name is trimmed. A blank name is `error.nameRequired`, and a name of
  more than 80 characters is `error.nameTooLong`. An area of more than 60 characters is
  `error.areaTooLong`. A note of more than 280 characters is `error.noteTooLong`.
- **PLC-5** The defaults: `area` and `note` are empty, `tier` is 2, `location`, `rating` and
  `photo` are `null`. A photo that is not a photo id (PLC-2) is `null`. A cuisine that is a built-in id or a custom id (`isCustomId`) is kept, also when the doc has no
  style of that id; any other cuisine is `other`. A tier that is not an integer from 1 to 4 is 2. A rating
  that is not an integer from 1 to 5 is `null`. A location that is not valid is `null`.
- **PLC-6** The built-in cuisines are the 45 ids of `src/cuisines.js`, ordered by group. The
  groups, in order, are `GROUPS`:
  - `origin`: `spanish`, `tapas`, `mexican`, `japanese`, `italian`, `asian`, `indian`,
    `peruvian`, `mediterranean`, `american`, `chinese`, `thai`, `vietnamese`, `korean`,
    `taiwanese`, `arabic`, `moroccan`, `greek`, `latin`, `venezuelan`, `texmex`, `grill`,
    `gourmet`, `international`.
  - `dish`: `pizza`, `burger`, `kebab`, `sushi`, `poke`, `ramen`, `chicken`, `sandwiches`,
    `seafood`, `bakery`.
  - `diet`: `vegetarian`, `healthy`, `vegan`, `glutenfree`, `halal`.
  - `moment`: `cafe`, `dessert`, `breakfast`, `snacks`, `icecream`.
  - `other`: `other`, always the last.

  Each has an emoji and the text `cuisine.<id>`. `cuisineOf(id, custom)` looks in the
  built-ins first, then in the custom styles; an id in neither is shown as `other`. A custom
  id is `c-` and a uuid (`isCustomId`). The tile colour is the index of a built-in in
  `CUISINES` mod 4 + 1, or a stable hash of a custom id mod 4 + 1 (`wheelIndex`).
- **PLC-7** `editPlace` changes the name, cuisine, area, tier, location, rating, note and photo of
  one place, with the checks of PLC-4 and PLC-5. A field that is not given is kept; a `photo` of
  `null` removes the photo. The id, favorite,
  dishes and created date never change.
- **PLC-8** `deletePlace` removes one place. The toast offers **Undo** and **Dismiss**
  (`toast.dismiss`) with no time limit (`src/toast.js`): Undo, Dismiss or the next change to the
  doc hides it, so an old Undo never applies over a newer doc. A toast with no button hides after
  3 seconds.
- **PLC-9** `toggleFavorite` flips `favorite` of one place.
- **PLC-10** An id that is not in the doc is `error.placeMissing`, and the state is the same
  object.
- **PLC-38** A cooking style of the user is `{ id, name, emoji }` (`validCuisine`, `cleanCuisine`).
  The id is `c-` and a uuid (`isCustomId`). The name is trimmed, not blank and at most 80
  characters. The emoji is trimmed, not empty and at most 16 UTF-16 units.
- **PLC-39** `addCuisine` puts a style last, with a new id. `editCuisine` changes the name or the
  emoji of one style and keeps its id. A blank name is `error.cuisineNameRequired`, a name of
  more than 80 characters is `error.cuisineNameTooLong`, and an emoji that is empty or too long
  is `error.cuisineEmojiRequired`. A name equal, with no regard to case, to the name of another
  style or to a built-in name in the current language (the view passes them) is
  `error.cuisineExists`.
- **PLC-40** `deleteCuisine` removes one style. The places keep its id and show `other` until a
  style of that id exists again. An id that is not a style of the doc is `error.cuisineMissing`
  for `editCuisine` and `deleteCuisine`, and the state is the same object.

## Dishes

- **PLC-11** `parsePrice` reads the text of a price field. It removes `€` and spaces. An empty text
  is `{ cents: null }`. A text of digits with up to two decimals, after `.` or `,`, is whole cents
  with integer math, so `14,50` is 1450. Any other text, and a price over `MAX_PRICE` (99999
  cents), is `error.priceInvalid`.
- **PLC-12** `addDish` appends a dish to the end of one place. The name is trimmed. A blank name,
  or a name that is not text, is `error.dishNameRequired`. A name of more than 80 characters is
  `error.dishNameTooLong`. A note of more than 280 characters is `error.noteTooLong`. A price that
  is not `null` or an integer from 0 to `MAX_PRICE` is `error.priceInvalid`.
- **PLC-13** The defaults of a dish: `price`, `rating` and `photo` are `null`, `star` is off, `note` is
  empty. A rating that is not an integer from 1 to 5 is `null`. A photo that is not a photo id
  (PLC-2) is `null`. `star` is on only for `true`.
  `editDish` keeps a field that is not given and checks the others as PLC-12 says; a `photo` of
  `null` removes the photo. `deleteDish`
  removes one dish.
- **PLC-14** An unknown place is `error.placeMissing`, as PLC-10 says. A dish id that is not in
  its place is `error.dishMissing`. In both cases the state is the same object. `sortDishes`
  returns the star dishes first and keeps the order inside each group.
- **PLC-15** The filters are `{ tiers, km, favorites, cuisines, maxPrice }`. The defaults are
  `tiers` `[1, 4]`, `km` `null`, `favorites` off, `cuisines` empty and `maxPrice` `null`.
  `normalizeFilters` gives each bad field its default. `tiers` is two integers from 1 to 4, sorted.
  `km` is 1, 2, 5, 10 or `null`. `cuisines` keeps the built-in ids in `CUISINES` order, then the
  well-formed custom ids (`isCustomId`), also when the doc has no style of that id. `maxPrice` is an integer number
  of cents or `null`. The query is not a filter and is not stored.
- **PLC-16** `visiblePlaces` keeps a place when its tier is inside `tiers`, it is a favourite
  when `favorites` is on, and its cuisine is in `cuisines` when that list is not empty. Only the
  ids of `cuisines` that `cuisineOf(id, state.cuisines)` finds count: a custom id with no style in
  the doc is ignored, and a list of only such ids filters nothing. The cuisine of a place is
  `cuisineOf(place.cuisine, state.cuisines).id`, so a place with an orphan custom id is `other`.
- **PLC-17** The query is folded: accents removed, lower case, outer spaces trimmed. It matches
  the name, the area, the cuisine name and the dish names. `names` gives the cuisine text in the
  current language and the name of each custom style, by id; with no entry the cuisine id is used. A blank query matches every place.
- **PLC-18** `km` filters only when a position is given. A place with no location, or farther
  than `km`, then drops out. With no position the distance filter keeps every place. The `km` of a
  row is `null` with no position or no location.
- **PLC-19** The order is by `km` ascending with a position, and places with no location last.
  With no position it is by `created`, newest first. Ties are by `id`. `candidateDishes` takes the
  visible places with no query, in that order, and lists their dishes in `sortDishes` order. While
  `maxPrice` is set, a dish with no price or a price above it drops out.

## Screen

- **PLC-20** Explore lists the places as cards, in the order of PLC-19, from `visiblePlaces` with
  the text of the search, the filters of the device (PLC-32) and the location of the fresh fix
  (`currentFix`, LOC-7), or no position when there is none.
- **PLC-21** A card starts with a media band: the emoji of the cuisine on `--tile-<n>`, a soft
  tint of `--wheel-<n>` (n is `wheelIndex(cuisine, state.cuisines)`: for a built-in its index in
  `CUISINES`, modulo 4, plus 1; for a custom style a hash of its id). The card, the tile and the
  roulette take the emoji and the name from `cuisineOf(id, state.cuisines)` and `cuisineName`. A place
  whose photo is on the device shows the photo over the tint and the emoji (`object-fit: cover`);
  the capsules stay on top. On the
  bottom of the band, the distance of LOC-6 (when a fresh fix and a location of the place are
  known) and the area, then the own rating with a star and the tier as `tier.<n>` (`€` to
  `€€€€`). The heart is on the band. Below the band: the name, the cuisine, and up to two star
  dishes in `sortDishes` order in a tray under `explore.mustOrder`. A place with a location has
  a route button, `place.routeNamed`, that opens `routeUrl` in a new tab. The roulette keeps the
  cuisine tile, which holds no text. The detail starts with a hero band of the same tint, emoji
  and photo (PLC-24).
- **PLC-22** The search above the cards filters them at each key, as PLC-17 says. It is not
  stored. Its visible label `explore.searchLabel` stands above it. With no place, the search and its label hide and Explore shows `explore.emptyTitle`,
  `explore.empty` and **Add place**. With places and no match, it shows `explore.noMatch`.
- **PLC-23** **+** and **Add place** open the sheet of a new place. **+** hides while a place
  detail is open, at every width. A tap on a card opens its
  detail (LAY-3); from 840px the card of the open place is marked. A tap on the heart flips the
  favourite (PLC-9). A tap on the route button opens the route (PLC-21). A card slides left to
  show **Delete** (PLC-26).
- **PLC-24** The detail starts with a 16:9 hero band: the emoji of the cuisine on `--tile-<n>`
  (PLC-21), the photo over it when the place has one, and the name and `place.meta` on a dark
  scrim at its bottom. Below the band, one stat tile for each fact the place has, its name above
  its value: `filter.price` with the tier, `place.rating` with the rating, `filter.distance` with
  the distance from a fresh fix (LOC-6, LOC-7), and `place.dishes` with the number of dishes.
  Then one action bar: **Route** (PLC-29), a text button that fills the bar, then the icon
  buttons heart, **Edit** (`place.edit`) and **Delete** (`place.deleteNamed`). Then the note,
  in a card with an accent edge under the title `place.note`; with no note the card hides. Then
  the dishes, star dishes first (`sortDishes`). A dish shows its photo (PLC-41), its star, its name, its rating,
  its note on one line and its price in EUR in the language of the screen
  (`Intl.NumberFormat`, so 1450 is `14,50 €` in Spanish and `€14.50` in English). With no dish it
  shows `place.noDishes`. **Back** and Escape close it.
- **PLC-25** The place sheet has first a photo (PLC-37), then a name (80 characters), a cuisine (a select of the sections of `cuisineSections(state.cuisines)`:
  one `<optgroup>` labelled `cuisine.group.<group>` for My styles, only with a style, then `origin`, `dish`, `diet`
  and `moment`, then `other` alone; `other` for a new place; a place whose cuisine `isOrphan` gets one more
  hidden option, its value that id and its text the one of `other`, so a save keeps the id), an area (60 characters), a tier (four segments, `€` to `€€€€`; 2 for a
  new place), a rating (five stars; a tap on the current rating clears it) and a note (280
  characters), with the location of PLC-28 before the note. **Save** runs `addPlace` or
  `editPlace`. The form is `novalidate`: a name error (`error.nameRequired`, `error.nameTooLong`)
  shows in `#place-name-error` under the name, with `aria-invalid`, and the name takes the focus;
  any other error shows in the toast. The sheet stays open. **Close**, a tap on the veil,
  a drag down of the head and Escape close it with no save. Only one sheet is open at a time
  (`ui.sheet` is `place`, `dish`, `filter` or null), and Escape closes that one.
- **PLC-26** **Delete**, in the detail or behind a card, runs `deletePlace`. A card that shows
  closes first (`collapse`). The toast `toast.placeDeleted` offers **Undo** with no time limit (PLC-8).
- **PLC-27** Export writes the places doc. Import reads a file through `normalizePlaces` and asks
  `import.confirm` with the count `places.count` before it replaces the doc. With a session it
  asks `import.confirmMerge` and merges (`mergePlaces`): a place of the backup that is not in the
  doc goes first, a place of both takes the fields of the backup and keeps its own dishes that the
  backup lacks, a style of the backup that is not in the doc goes last, a style of both takes the
  name and emoji of the backup, and nothing is deleted, so the import queues no tombstone (SYN-5). The toast
  offers **Undo** in both cases.
- **PLC-28** The location field of the place sheet shows the location as `location.pair` (lat and
  lng to 5 decimals) or `location.none`. **Use my position** reads the position once (LOC-7) and
  puts it in the field; an error shows in the toast. **Clear** empties the field. The link field
  has the visible label `location.link` above it. It and **Apply** (or Enter) read the text with
  `parseLocation`; an error (`error.shortLink`, `error.locationInvalid`) shows in
  `#location-link-error` under the field, with `aria-invalid`, the field takes the focus and keeps its text. **Apply** is off
  while the link is blank, **Clear** while there is no location. The location is stored only on
  **Save**.
- **PLC-29** **Route** is a link to `routeUrl` of the location, opened in a new tab with
  `rel="noopener"`. It is hidden when the place has no location.
- **PLC-30** **Add dish**, an icon button (`dish.add`) beside the title of the dishes, opens the dish sheet of a new dish, and
  a tap on a dish opens it to edit. The sheet has first a photo (PLC-41), then a name (80 characters), a price (a text field
  read by `parsePrice`; the field of a dish to edit shows the price with two decimals in the
  language of the screen), **Star dish** (a switch), a rating (five stars; a tap on the current
  rating clears it) and a note (280 characters). The form is `novalidate`. **Save** runs `addDish`
  or `editDish`; a name error (`error.dishNameRequired`, `error.dishNameTooLong`) shows in
  `#dish-name-error` and a price error in `#dish-price-error`, both at once, each with
  `aria-invalid`, and the first invalid field takes the focus. Any other error shows in the toast.
  The sheet stays open. **Close**, a tap on the veil, a
  drag down of the head and Escape close it with no save.
- **PLC-31** **Delete dish**, in the sheet of a dish to edit, closes the sheet, closes the row of
  the dish (`collapse`) and runs `deleteDish`. The toast `toast.dishDeleted` offers **Undo** with no
  time limit (PLC-8).
- **PLC-32** The filter chips stand under the search, in one row that scrolls sideways; a
  horizontal drag on the row scrolls it and does not change the section. The chips are
  **Price**, **Distance**, **Favourites** and **Cuisine**; the roulette in Dishes mode adds
  **Max price** after **Price** (`renderChips` with the mode `dishes`). A chip with a value is
  pressed (`aria-pressed`, the `--ink` fill). The row hides with the search when there is no place.
  Each change applies at once and is saved under `pwa-foodie.filters` (`saveFilters`); Explore
  and the roulette share it.
- **PLC-33** **Favourites** flips `favorites`. Each other chip opens `#filter-sheet` at its part,
  with the chip name as the title. **Done**, a tap on the veil, a drag down of the head and
  Escape close it. **Clear filter**, in the foot of every part but Distance, sets the default of
  PLC-15 for that part.
- **PLC-34** **Price** shows `filter.price` for `[1, 4]`, one `tier.<n>` for one tier, else
  `filter.tiers`. Its part is one slider over the four tiers with two thumbs, **From** (left)
  and **To** (right), two range inputs with `aria-valuetext` `tier.<n>`; the value above it is
  one `tier.<n>` when they meet, else `filter.tiers`. A thumb that passes the other one pushes it
  along. The part of **Distance** is one slider with one thumb over the stops of `DISTANCES`
  (`filter.within`), then **Any** (`filter.any`) at the right end; the fill runs from the left end
  to the thumb, and the value above it names the stop (LOC-9). **Cuisine** shows `filter.cuisine` with none,
  the emoji and name of one, else `filter.cuisines` with the count. It counts only the ids that
  PLC-16 applies. Its part has, for each section of `cuisineSections(state.cuisines)` but
  `other`, a muted heading `cuisine.group.<group>` over one chip for each of its cuisines, then the chip of `other`
  with no heading; a tap adds or removes it.
- **PLC-35** **Max price** shows `filter.maxPrice` or `filter.upTo` with the price in EUR. Its
  part is a price field, read by `parsePrice` on **Apply** or Enter; an empty field clears the
  filter. The field has the visible label `filter.maxPrice` above it. An error shows in
  `#filter-max-input-error` under the field, with `aria-invalid`; the field takes the focus and the
  sheet stays open. The field shows the current
  price with two decimals in the language of the screen.
- **PLC-36** The card `explore.decideTitle`, under the kicker `explore.decideKicker`, stands under
  the chips, with **Go to the roulette**,
  which opens the Roulette section with the same filters. It hides with no place.
- **PLC-37** The photo field of the place sheet: with no photo, a dashed tile `place.photoAdd`
  with `place.photoHint`, the label of a file input (`accept="image/jpeg,image/webp,image/*"`,
  with no `capture`, so Android offers the camera and the gallery). With a photo: the photo, then
  `place.photoReplace` (the same kind of input) and `place.photoRemove`. **Save** first shrinks a
  picked picture (`shrinkPhoto`): the longest side to `PHOTO_SIDE` (1280 px), then WebP at
  quality 0.8, 0.7 … 0.4, then JPEG at the same qualities, until the file is at most
  `PHOTO_LIMIT` (307200 bytes); else `error.photoTooLarge`. A file that does not decode is
  `error.photoUnreadable`. Both keep the sheet open. `storePhoto` keeps the file in the IndexedDB
  database `pwa-foodie-photos` (store `photos`, keyed by the id), marks it for upload (store
  `uploads`) and gives its id, the lowercase hex SHA-256 of the bytes (`isPhotoId`). **Delete all
  data** deletes the database too (SET-2).
- **PLC-41** A dish has a photo too. The dish sheet has the photo field of PLC-37, with the same
  texts, the same shrink on **Save** and the same errors. In the detail, a dish with a photo
  starts its row with the photo as a square thumbnail (`dish-row-photo`); a dish with no photo,
  or whose photo is not on the device yet, has no thumbnail. `photoIds` names the photos of the
  places and of their dishes, so the upload and the download of SYN-12 cover both, and the API
  keeps a photo that a live dish names as it keeps one of a place.

## Location

- **LOC-1** A location is valid when `lat` is a finite number from -90 to 90 and `lng` is a
  finite number from -180 to 180. Any other value is not a location.
- **LOC-2** `parseLocation` reads a pasted text. A short link (`maps.app.goo.gl` or `goo.gl/maps`)
  is `error.shortLink`. Other text that is not a location is `error.locationInvalid`.
- **LOC-3** A bare pair is `lat, lng` with optional spaces around the comma, and nothing else in
  the text. A Google Maps URL (a `google.*` host with a `maps.` host or a `/maps` path) is decoded
  first. The pair comes from, in order: `!3d<lat>!4d<lng>`, then `q=`, `query=` or `ll=`, then
  `@<lat>,<lng>`. The `q=`, `query=` or `ll=` pair has a decimal point in both numbers and ends
  the value (end of text, `&` or `#`). The `@` pair counts only on a `/maps/place/` or a bare
  `/maps/@` path: the centre of a `/maps/dir/` or `/maps/search/` view is not a place. A link with
  no pair, or a pair out of range, is `error.locationInvalid`.
- **LOC-4** `distanceKm` is the haversine distance in km, with an earth radius of 6371 km.
  `routeUrl` is `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>`.
- **LOC-5** A position fix is `{ location, at }`. It is fresh when `now - at` is less than
  `FIX_MS` (600000 ms, 10 minutes).
- **LOC-6** `distanceLabel` is `distance.m` with metres rounded to 50 and at least 50, while the
  rounded metres are below 1000. Otherwise it is `distance.km` with km to one decimal, so 0.98 km
  is 1 km, never 1000 m.
- **LOC-7** `readPosition` reads the Geolocation API once, with a timeout of 10000 ms and a
  `maximumAge` of 60000 ms. A read that works gives `{ location }` and keeps the fix
  `{ location, at }` in memory (`setFix` of `src/ui/context.js`); it is never stored. A refusal is
  `error.positionDenied`, and any other failure, or no Geolocation API, is
  `error.positionUnavailable`. `currentFix` gives the fix while it is fresh (LOC-5), else `null`.
- **LOC-8** The app never asks for the position without a tap. `silentFix` reads the position
  only when the Permissions API says `granted` for `geolocation`; any failure leaves the fix as
  it was, with no message.
- **LOC-9** A pick of a distance in the filter sheet, on the release of its thumb, reads the
  position (LOC-7) and leaves the sheet open; during the read the thumb stays where it was let go;
  the chip shows `filter.locating` meanwhile. A read that works sets `km`. A read that fails
  shows its error in the toast and leaves `km` as it was; the answer of a read that a newer pick
  followed is ignored. **Any** sets `km` to `null` with no read. `distanceChip` of
  `src/filters.js` gives the chip, which is pressed exactly when the distance filters: with `km`
  and a fresh fix it is `filter.within`, pressed, with `data-state="error"` after a failed read;
  after a failed read with nothing to filter it is `filter.noPosition` (`data-state="error"`); a
  saved `km` with no fresh fix is `filter.waiting` (`data-state="waiting"`) and filters nothing
  (PLC-18). The failure mark stays until the next pick or a new fix (LOC-10).
- **LOC-10** Each time Explore comes into view, also at the start, it calls `silentFix` (LOC-8). A
  read that gives a new fix clears the failure mark of LOC-9 and renders the screen again, so the
  distances, the order of PLC-19 and the distance filter use it.
