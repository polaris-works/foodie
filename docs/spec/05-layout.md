# Layout and navigation

Rules of `src/sections.js`, `src/onboarding.js`, the views `nav` and
`onboarding` of `src/ui/`, and the layout of Settings.

## Size classes

The size classes, the navigation element, the `pane` layout and the safe areas are the rules
LAY-1 to LAY-4 of the design system (04-design-system). In this app the Explore section uses the
`pane` layout (LAY-3): the cards in the list, the place in the detail. From 840px, with no place
open, the detail says `place.pick`. The Roulette section is one centred column; from 840px, while
a result shows, the wheel and the result card stand side by side (RUL-10).

## Navigation

- **NAV-1** The sections are `explore`, `roulette` and `settings`, in the order of `SECTIONS`.
  The app starts on `explore`. The navigation
  shows one item for each section (MOD-1). The current one has
  `aria-current="page"`, and its title is the title of the header.
- **NAV-2** A horizontal slide of at least 60 px that starts in the header or the content, out of
  a row and of a field, goes to the next section (slide left) or the previous one (slide right).
  It stops at the first and the last section. The content comes in from its side.
- **NAV-3** Each view has its own address (`src/router.js`): `#/explore`, `#/roulette`,
  `#/settings`, and `#/place/<id>` for the detail of a place in Explore, with the id URL-encoded.
  An empty hash is `#/explore`. Any other address, or an id that does not decode, shows the
  `not-found` view: the heading `notFound.title`, the text `notFound.text` and the primary button
  `notFound.go`, which goes to Explore. No navigation item is current there. The navigation items
  are links to their addresses.
- **NAV-4** A change of section, and the open of a place, adds a history entry. Back and Forward
  show the route of their entry and add none; the Back button of the detail and Escape on it are
  the Back of the browser. An address that opens on another route keeps `#/explore` under it, so
  that Back from it stays in the app. A place that is not in the doc closes its detail; it replaces
  its entry and adds none.
- **NAV-5** The title of the document is the heading of the view, or the name of the open place,
  then ` - ` and `app.title`. After a change of route the focus goes to the heading of the header;
  when a detail closes it goes to the card of that place. The first view at the start moves no
  focus.
- **NAV-6** The first element of the page is the skip link `app.skip`, off screen until it has
  the focus. It moves the focus to `main#main` and leaves the address as it is. On GitHub Pages an
  unknown path gets `404.html`, which replaces it with the `#/not-found` address of the app.

## Modal layers

- **LYR-1** The place, dish, filter and cooking style sheets, What's new and the account screens
  are modal layers (`src/ui/layer.js`). While one is open, the skip link, the header, the content,
  the add button, the navigation and the toast are `inert`. Tab and Shift+Tab stay inside the
  layer, and its first field or its close button has the focus. The open adds a history entry
  with the same address: Back closes the layer and the view stays. Escape closes the top layer.
  An account screen that must stay keeps its entry: Back goes forward to it again and adds no
  entry. The toast comes after the content in the page, so Tab reaches it last. On close the focus goes back to the control
  that opened the layer, or to the heading of the header when that control is gone.

## Modules

- **MOD-1** Settings turns no section off: the Roulette section (09-roulette) and the "Can't decide?"
  card of Explore (PLC-36) always show.
- **MOD-2** The start removes `pwa-foodie.modules`, the sections that an older version turned off.

## Settings

- **SET-1** Settings is a column of groups, each a `list-group-head` above a `list-group` of
  settings rows, as in pwa-shopping-list: **Backup** (**Export**, **Import**, **Delete all data**), **Preferences**
  (**Language**, **Hand**, **Theme**), **Cooking styles** (SET-3), **App** (INS-2) and **Help** (ONB-3, ONB-6),
  then the version lines (VER-4). A row of Preferences shows its current value and a chevron, and
  a tap on it opens the native picker of its select. A row that opens something ends with a
  chevron.
- **SET-2** **Delete all data** is the last row of Backup, in the colour of danger, with no
  chevron. It asks `reset.confirm`, or `reset.confirmLocal` with a session, which also says that
  the session closes. A yes removes each `localStorage` key of the app, `<slug>.*` (`resetAll`),
  and no key of another app of the origin, and the photos (PLC-37), then loads the page again: the app starts as a new
  install, with the walkthrough (ONB-1), and a device that had a session opens Sign in (ACC-1). It
  has no Undo. When the removal fails, `error.resetFailed` shows and nothing else changes. The
  caches of the worker stay.
- **SET-3** **Cooking styles** lists the styles of the user (PLC-38) in the order of the doc, one
  row each with its emoji, its name and a chevron, then **Add a cooking style** (`cuisine.add`).
  With no style, the hint `cuisine.empty` comes first. A row opens the style sheet
  (`cuisine.editTitle`), Add opens it empty (`cuisine.newTitle`): the name, a grid of food emoji
  whose pressed one is the emoji of the field **Or type any emoji**, and Save; an edit also has
  Delete. Save runs `addCuisine` or `editCuisine` with the built-in names of the current
  language. An error of PLC-39 shows under its field (`aria-invalid`) and the sheet stays open;
  `error.cuisineMissing` shows in the toast and the sheet closes. Delete closes the sheet and the
  toast `toast.cuisineDeleted` offers **Undo** with no time limit (PLC-8, PLC-40). Escape, Close, the veil
  and a slide down close the sheet with no save.

## Walkthrough

- **ONB-1** The walkthrough shows at the start of a new install only: no `pwa-foodie.onboarded`
  flag and no stored doc. A storage that cannot be read counts as seen.
- **ONB-2** It has the pages of `PAGES`, each with a drawing, a title and a text: add your
  places and dishes (`places`), filter by price and distance (`filters`), spin the roulette
  (`roulette`) and start with some places (`sample`). A text names a control as a key, such as `+`. **Next** goes forward, **Skip**
  and Escape close it, a slide or the arrow keys turn a page. The last page has **Start** in
  place of **Next**, and no **Skip**.
- **ONB-3** A close stores the flag and shows Explore, with the focus on its heading, also when
  the walkthrough opened from Settings. **Show the introduction** in Settings opens it again.
- **ONB-4** The last page has the switch **Add the examples** (`onboarding.sample.switch`), on at
  each open of the walkthrough. It shows only while the doc has no places, so a walkthrough opened
  again from Settings, or after a sign-in that brought places, offers nothing. With no offer the
  page reads `onboarding.sample.titleNoSample` and `onboarding.sample.textNoSample`. On another
  page, or with no offer, its room stays empty, so the page does not move. It is at most 384px (`--switch-max`)
  wide.
- **ONB-5** **Start** with the switch on adds the 8 sample places of `SAMPLE` before the places of
  the doc, with no message: invented names, a cuisine, a price tier and two dishes each with a
  price, the first one a star, in the language of the screen (`sample.<key>`). A sample place has
  the id `sample-<key>`; one that the doc already has is left out. They are ordinary places: they
  sync. **Skip**, Escape and **Start** with the switch off add nothing.
- **ONB-6** Settings has **Delete the sample places** (`settings.deleteSample`) in **Help**, below
  **Show the introduction**, while a place with a `sample-` id exists. It deletes every sample
  place, with the toast `toast.sampleDeleted` and **Undo**, and puts the focus on **Show the
  introduction**.
