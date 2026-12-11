// Mock behaviour of the app: just enough to click through the design. No data is kept.
(() => {
  const $ = (id) => document.getElementById(id);
  // Routes: `#/explore`, `#/place/<id>`, `#/roulette`, `#/settings`. A route swaps the header, main, FAB and nav
  // of its page in place, so Back and Forward stay inside this document (UX NAV-1 to NAV-4).
  const PAGES = { explore: 'explore.html', place: 'explore--place.html', roulette: 'roulette.html', settings: 'settings.html' };
  const parse = (hash) => {
    const [, view, id] = /^#\/(\w+)(?:\/(.+))?$/.exec(hash) ?? [];
    if (view === 'place' && id) return { view, id: decodeURIComponent(id) };
    return PAGES[view] && view !== 'place' ? { view } : null;
  };
  const format = ({ view, id }) => (view === 'place' ? `#/place/${encodeURIComponent(id)}` : `#/${view}`);
  // The route this file already shows, so the first render needs no fetch.
  const file = location.pathname.split('/').pop() || 'explore.html';
  const pageView = file.split(/--|\./)[0];
  let shown = file === PAGES.place ? { view: 'place', id: 'a' } : { view: PAGES[pageView] ? pageView : 'explore' };
  // A state page (`explore--sheet.html`) stands for its route until the first route change.
  let domPage = PAGES[shown.view];
  const docs = {};
  const load = (page) => (docs[page] ??= fetch(page).then((res) => res.text()).then((html) => new DOMParser().parseFromString(html, 'text/html')));

  const setTitle = () => { document.title = `${$(shown.view === 'place' ? 'place-title' : 'title').textContent.trim()} - Spinach`; };
  // i18n.js translates the first page after this script has run.
  document.addEventListener('mock:localized', setTitle);
  // `from` is the route left by Back: its place card gets the focus. Without `focus` (first load) nothing moves.
  let latest;
  const render = async (route, { focus = true, from } = {}) => {
    latest = route;
    const page = PAGES[route.view];
    const [doc, list] = await Promise.all([load(page), load(PAGES.explore)]);
    // A quicker second route change wins over this one.
    if (latest !== route) return;
    if (page !== domPage) {
      for (const selector of ['.app-header', 'main', '#fab', '.nav-bar']) {
        const fresh = document.importNode(doc.querySelector(selector), true);
        document.querySelector(selector).replaceWith(fresh);
        fresh.dispatchEvent(new CustomEvent('mock:render', { bubbles: true }));
      }
      domPage = page;
    }
    if (route.view === 'place') {
      const card = list.querySelector(`.place-card[data-id="${CSS.escape(route.id)}"] .place-card-name`);
      if (card) $('place-title').textContent = card.textContent;
    }
    shown = route;
    setTitle();
    if (!focus) return;
    const heading = $('title');
    heading.tabIndex = -1;
    const card = from?.view === 'place' && document.querySelector(`.place-card[data-id="${CSS.escape(from.id)}"] .place-card-open`);
    (card || heading).focus();
  };
  const go = (route) => {
    if (format(route) === location.hash) return;
    history.pushState(null, '', format(route));
    render(route);
  };
  // Back with a sheet open pops its `{ sheet: true }` entry: it closes the sheet and keeps the view (UX NAV-14).
  addEventListener('popstate', () => (opener ? hideSheets() : render(parse(location.hash) ?? { view: 'explore' }, { from: shown })));

  // A deep link keeps Explore under it, so Back from it lands in the app, not outside it.
  const start = parse(location.hash) ?? shown;
  history.replaceState(null, '', '#/explore');
  if (start.view !== 'explore') history.pushState(null, '', format(start));
  render(start, { focus: false });

  // Sheets: each page holds every sheet in a hidden `.sheet-layer`; the veil, the head button, Escape or Back
  // closes it. While one is open the page under it is inert, and closing it gives the focus back (UX DESK-1, DESK-2, LAY-8).
  const BACKGROUND = '.skip-link, .app-header, main, .fab, .nav-bar, #toast';
  let opener = null;
  const setInert = (inert) => document.querySelectorAll(BACKGROUND).forEach((element) => { element.inert = inert; });
  const openSheet = (id) => {
    const layer = document.getElementById(id);
    if (!layer) return;
    if (!opener) {
      opener = document.activeElement;
      setInert(true);
      history.pushState({ sheet: true }, '');
    }
    layer.hidden = false;
    const first = (selector) => [...layer.querySelectorAll(selector)].find((element) => element.checkVisibility());
    (first('input') ?? first('button'))?.focus();
  };
  const hideSheets = () => {
    document.querySelectorAll('.sheet-layer').forEach((layer) => { layer.hidden = true; });
    setInert(false);
    // A deleted cuisine row is hidden: the focus goes to the toast's Undo, else to Add (UX LAY-8).
    [opener, $('toast-action'), $('cuisine-add')].find((element) => element?.isConnected && element.checkVisibility())?.focus();
    opener = null;
  };
  // The sheet's history entry goes too, so the next Back leaves the view; popstate then hides the sheet.
  const closeSheets = () => (history.state?.sheet ? history.back() : hideSheets());

  document.addEventListener('click', (event) => {
    if (event.target.matches('.sheet-veil') || event.target.closest('.sheet-head .button')) return closeSheets();
    // `#main` is no route: the skip link moves the focus and leaves the hash alone (UX NAV-13).
    if (event.target.closest('.skip-link')) {
      event.preventDefault();
      $('main').tabIndex = -1;
      return $('main').focus();
    }
    const target = event.target.closest('button');
    if (!target) return;
    // Undo or Dismiss hides an action toast; it has no timer (UX FORM-11).
    if (target.matches('#toast-action, #toast-close')) $('toast').hidden = true;

    const view = target.dataset.view;
    if (view && PAGES[view]) return go({ view });
    if (target.matches('.place-card-open')) return go({ view: 'place', id: target.closest('.place-card').dataset.id });
    if (target.id === 'roulette-open') return go({ view: 'place', id: 'a' });
    if (target.id === 'place-back') return history.back();
    if (target.id === 'explore-spin') return go({ view: 'roulette' });
    if (target.matches('#fab, #explore-add, #place-edit')) return openSheet('place-sheet');
    if (target.matches('#dish-add, .dish-row-open')) return openSheet('dish-sheet');
    if (target.matches('.filter-chip[aria-haspopup]')) return openFilter(target);
    if (target.matches('.filter-chip')) return target.setAttribute('aria-pressed', String(target.getAttribute('aria-pressed') !== 'true'));
    if (target.id === 'show-whatsnew') return openSheet('whatsnew-sheet');
    if (target.matches('.cuisine-row, #cuisine-add')) return openCuisine(target);
    if (target.matches('.emoji-pick')) return pickEmoji(target.textContent);
    if (target.id === 'cuisine-delete') return deleteCuisine();
  });

  // Cooking styles: the sheet edits a row or adds one; Delete closes it and offers Undo in the toast.
  let editing = null;
  const pickEmoji = (emoji) => {
    $('cuisine-emoji').value = emoji;
    document.querySelectorAll('.emoji-pick').forEach((pick) => pick.setAttribute('aria-pressed', String(pick.textContent === emoji)));
  };
  const showError = (shown) => {
    $('cuisine-name-error').hidden = !shown;
    $('cuisine-name').toggleAttribute('aria-invalid', shown);
  };
  const openCuisine = (row) => {
    editing = row.matches('.cuisine-row') ? row : null;
    $('cuisine-sheet-title').textContent = editing ? 'Edit cooking style' : 'New cooking style';
    $('cuisine-delete').hidden = !editing;
    $('cuisine-name').value = editing?.querySelector('.settings-row-label').textContent ?? '';
    pickEmoji(editing?.querySelector('.cuisine-emoji').textContent ?? '');
    showError(false);
    openSheet('cuisine-sheet');
  };
  const deleteCuisine = () => {
    const name = editing.querySelector('.settings-row-label').textContent;
    const row = editing;
    row.hidden = true;
    closeSheets();
    $('toast-text').textContent = `“${name}” deleted.`;
    $('toast-action').textContent = 'Undo';
    $('toast-action').hidden = false;
    $('toast-action').onclick = () => { row.hidden = false; $('toast').hidden = true; };
    $('toast').hidden = false;
  };
  document.addEventListener('submit', (event) => {
    event.preventDefault();
    if (event.target.id === 'cuisine-form') {
      const name = $('cuisine-name').value.trim().toLowerCase();
      const taken = [...document.querySelectorAll('.cuisine-row:not([hidden]) .settings-row-label')]
        .some((label) => label.closest('.cuisine-row') !== editing && label.textContent.toLowerCase() === name);
      if (taken) return showError(true);
    }
    // Place and dish: an empty name or a price that is no number shows its error under the field (UX FORM-2).
    const checks = { 'place-form': { 'place-name': (v) => v }, 'dish-form': { 'dish-name': (v) => v, 'dish-price': (v) => !v || /^\d{1,3}([.,]\d{1,2})?$/.test(v) } }[event.target.id] ?? {};
    const wrong = Object.entries(checks).filter(([id, ok]) => {
      const shown = !ok($(id).value.trim());
      $(`${id}-error`).hidden = !shown;
      if (shown) $(id).setAttribute('aria-invalid', 'true'); else $(id).removeAttribute('aria-invalid');
      return shown;
    });
    if (wrong.length) return $(wrong[0][0]).focus();
    closeSheets();
  });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeSheets(); });

  // The filter sheet shows the part of the chip that opened it, under the chip's name.
  const FILTER_PARTS = { price: 'filter-price', distance: 'filter-distance', cuisine: 'filter-cuisine', maxPrice: 'filter-max' };
  const openFilter = (chip) => {
    for (const [name, id] of Object.entries(FILTER_PARTS)) if ($(id)) $(id).hidden = chip.dataset.filter !== name;
    $('filter-sheet-title').textContent = chip.querySelector('span').textContent;
    openSheet('filter-sheet');
  };

  // Price: a thumb that would pass the other one pushes it along; the fill and the value follow both.
  const TIERS = ['€', '€€', '€€€', '€€€€'];
  const KMS = ['< 1 km', '< 2 km', '< 5 km', '< 10 km', 'Any'];
  document.addEventListener('input', (event) => {
    if (!event.target.matches('.filter-range-input')) return;
    // Distance: one thumb, the fill runs from the first stop to it.
    if (event.target.id === 'filter-km') {
      const km = event.target;
      km.closest('.filter-range').style.setProperty('--to', km.value);
      km.setAttribute('aria-valuetext', KMS[km.value - 1]);
      km.closest('.filter-range').querySelector('output').textContent = KMS[km.value - 1];
      return;
    }
    const from = $('filter-from');
    const to = $('filter-to');
    if (event.target === from && Number(from.value) > Number(to.value)) to.value = from.value;
    if (event.target === to && Number(to.value) < Number(from.value)) from.value = to.value;
    const range = from.closest('.filter-range');
    range.style.setProperty('--from', from.value);
    range.style.setProperty('--to', to.value);
    from.setAttribute('aria-valuetext', TIERS[from.value - 1]);
    to.setAttribute('aria-valuetext', TIERS[to.value - 1]);
    range.querySelector('output').textContent = from.value === to.value ? TIERS[from.value - 1] : `${TIERS[from.value - 1]} – ${TIERS[to.value - 1]}`;
  });
})();
