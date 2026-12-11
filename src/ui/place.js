import { cuisineOf, cuisineName, cuisineSections, isOrphan, wheelIndex } from '#cuisines';
import { addPlace, editPlace, deletePlace, findPlace, toggleFavorite, DEFAULT_TIER } from '#places';
import { addDish, editDish, deleteDish, sortDishes, parsePrice } from '#dishes';
import { parseLocation, routeUrl, distanceKm, distanceLabel } from '#geo';
import { bindSheetDrag } from '#ds/sheet';
import { $, el, ui, state, t, lang, apply, render, fieldError } from '#ui/context';
import { icon } from '#ui/controls';
import { collapse } from '#ui/motion';
import { go } from '#ui/nav';
import { readPosition, currentFix } from '#ui/position';
import { shrinkPhoto, storePhoto, photoSrc } from '#ui/photos';
import { openLayer, closeLayer } from '#ui/layer';

// The decimals of a location as the sheet shows it: about 1 m.
const PAIR_DIGITS = 5;

// The tier, the rating, the location and the photo that the place sheet holds until Save. `photo` is
// the stored id, `file` a picked picture that Save shrinks and stores, `preview` its blob URL.
const draft = { tier: DEFAULT_TIER, rating: null, location: null, photo: null, file: null, preview: null };
// The rating and the photo that the dish sheet holds until Save, as in `draft`.
const dishDraft = { rating: null, photo: null, file: null, preview: null };
// The data was asked to persist in this start (UX PWA-5).
let persistAsked = false;

// The ground of a cuisine tile: one of the four wheel colours (PLC-21).
export const wheelOf = (cuisine, custom = []) => String(wheelIndex(cuisine, custom));

// The emoji tile of a place: a new one, or `node` filled again. The roulette shows the photo of a dish
// over it (PLC-21).
export const tile = (place, node = el('span', { className: 'place-tile' }), { withPhoto = false } = {}) => {
  const photo = withPhoto ? photoSrc(place.photo) : null;
  node.replaceChildren(cuisineOf(place.cuisine, state.cuisines).emoji, ...(photo ? [el('img', { className: 'place-tile-photo', src: photo, alt: '' })] : []));
  node.dataset.wheel = wheelOf(place.cuisine, state.cuisines);
  return node;
};

// The cuisine name, then the area when there is one.
export const metaOf = (place) => {
  const cuisine = cuisineName(cuisineOf(place.cuisine, state.cuisines), t);
  return place.area ? t('place.meta', { cuisine, area: place.area }) : cuisine;
};

// The distance as text, `1,5 km` in Spanish (LOC-6).
export const distanceText = (km) => {
  const { key, params } = distanceLabel(km);
  const number = new Intl.NumberFormat(lang);
  return t(key, Object.fromEntries(Object.entries(params).map(([name, value]) => [name, number.format(value)])));
};

// The tier, the distance in km when it is known, then the own rating when there is one.
export const facts = (place, km = null) => [
  el('span', { textContent: t(`tier.${place.tier}`) }),
  ...(km === null ? [] : [el('span', { textContent: distanceText(km) })]),
  ...(place.rating === null
    ? []
    : [el('span', { className: 'place-rating', title: t('place.rated', { rating: place.rating }) }, [icon('star', 'small'), el('span', { textContent: String(place.rating) })])]),
];

// The stat tiles of the detail (PLC-24): the tier, the rating, the distance and the number of dishes,
// each only when the place has it.
export const stats = (place, km = null) => {
  const stat = (key, value) => el('div', { className: 'place-stat' }, [el('dt', { textContent: t(key) }), el('dd', {}, value)]);
  return [
    stat('filter.price', [t(`tier.${place.tier}`)]),
    ...(place.rating === null ? [] : [stat('place.rating', [icon('star', 'small'), String(place.rating)])]),
    ...(km === null ? [] : [stat('filter.distance', [distanceText(km)])]),
    stat('place.dishes', [String(place.dishes.length)]),
  ];
};

export const flipFavorite = (id) => apply(toggleFavorite(state, id));

// The heart of a place: pressed for a favourite (PLC-9).
export const markFavorite = (button, place) => {
  button.setAttribute('aria-pressed', String(place.favorite));
  button.setAttribute('aria-label', t('place.favorite', { name: place.name }));
  return button;
};

// The row of `id` in `list`, while it shows, so that it closes before it leaves.
const shownRow = (list, id) => {
  const row = [...$(list).children].find((node) => node.dataset.id === id);
  return row?.offsetParent ? [row] : [];
};

// Deletes a place, with Undo in the toast (PLC-8). Its card closes first.
export const removePlace = (id) => {
  const place = findPlace(state, id);
  if (!place) return;
  collapse(shownRow('place-list', id), () => {
    if (!findPlace(state, id)) return;
    apply(deletePlace(state, id), { undoText: t('toast.placeDeleted', { name: place.name }) });
  });
};

export const price = (cents) => new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR' }).format(cents / 100);

// A price as the field shows it to edit: 14,50 in Spanish, 14.50 in English.
export const priceInput = (cents) =>
  new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }).format(cents / 100);

const rated = (rating) =>
  el('span', { className: 'place-rating', title: t('place.rated', { rating }) }, [icon('star', 'small'), el('span', { textContent: String(rating) })]);

// A dish: its photo, the star of a star dish, the name, the rating and the note, the price. A tap edits it.
const dishRow = (dish) => {
  const star = icon('star', 'small');
  star.removeAttribute('aria-hidden');
  star.setAttribute('role', 'img');
  star.setAttribute('aria-label', t('dish.starred'));
  const photo = photoSrc(dish.photo);
  const meta = [...(dish.rating === null ? [] : [rated(dish.rating)]), ...(dish.note ? [el('span', { className: 'dish-row-note', textContent: dish.note })] : [])];
  const node = el('li', { className: 'dish-row' }, [
    el('button', { className: 'dish-row-open', type: 'button', onclick: () => openDishSheet(dish.id) }, [
      ...(photo ? [el('img', { className: 'dish-row-photo', src: photo, alt: '' })] : []),
      ...(dish.star ? [star] : []),
      el('span', { className: 'dish-row-text' }, [
        el('span', { className: 'dish-row-name', textContent: dish.name }),
        ...(meta.length ? [el('span', { className: 'dish-row-meta' }, meta)] : []),
      ]),
      ...(dish.price === null ? [] : [el('span', { className: 'dish-row-price', textContent: price(dish.price) })]),
    ]),
  ]);
  node.dataset.id = dish.id;
  return node;
};

// The km to a place from a fresh fix, or null.
const kmTo = (place) => {
  const fix = currentFix();
  return fix && place.location ? distanceKm(fix.location, place.location) : null;
};

const pairText = (location) =>
  location
    ? t('location.pair', { lat: location.lat.toFixed(PAIR_DIGITS), lng: location.lng.toFixed(PAIR_DIGITS) })
    : t('location.none');

// Opens the detail of a place in Explore, from any section.
export const openPlace = (id) => go({ view: 'explore', placeId: id });

// The photo field of a sheet (PLC-25, PLC-41): `prefix` names its elements, `held` is the draft of the sheet.
const setPreview = (held, file) => {
  if (held.preview) URL.revokeObjectURL(held.preview);
  held.file = file;
  held.preview = file ? URL.createObjectURL(file) : null;
};

// With no photo, the tile Add a photo; with one, the photo, Replace and Remove.
const renderPhoto = (prefix, held) => {
  const photo = held.preview ?? (held.photo ? photoSrc(held.photo) : null);
  const hasPhoto = Boolean(held.file || held.photo);
  $(`${prefix}-photo-add`).hidden = hasPhoto;
  $(`${prefix}-photo-preview`).hidden = !hasPhoto;
  $(`${prefix}-photo-actions`).hidden = !hasPhoto;
  if (photo) $(`${prefix}-photo-preview`).src = photo;
  else $(`${prefix}-photo-preview`).removeAttribute('src');
};

const bindPhoto = (prefix, held) => {
  for (const id of [`${prefix}-photo-file`, `${prefix}-photo-replace`]) {
    $(id).addEventListener('change', (event) => {
      const [file] = event.target.files;
      event.target.value = '';
      if (!file) return;
      setPreview(held, file);
      renderSheet();
    });
  }
  $(`${prefix}-photo-remove`).addEventListener('click', () => {
    setPreview(held, null);
    held.photo = null;
    renderSheet();
  });
};

// PLC-37: the picked picture is shrunk and stored only on Save. Resolves to false when the save stops:
// the shrink failed, or the sheet `sheet` closed during it.
const keepPhoto = async (held, form, sheet) => {
  if (!held.file) return true;
  const save = form.querySelector('[type="submit"]');
  save.disabled = true;
  try {
    held.photo = await storePhoto((await shrinkPhoto(held.file)).blob);
    setPreview(held, null);
  } catch (error) {
    apply({ error: error?.key ? error : { key: 'error.notSaved' } });
    return false;
  } finally {
    save.disabled = false;
  }
  return ui.sheet === sheet;
};

export const openPlaceSheet = (id = null) => {
  const place = id === null ? null : findPlace(state, id);
  ui.sheet = 'place';
  ui.editing = place ? id : null;
  $('place-sheet-title').textContent = t(place ? 'place.editTitle' : 'place.new');
  const cuisineOption = (cuisine) => el('option', { value: cuisine.id, textContent: t('place.cuisineOption', { emoji: cuisine.emoji, name: cuisineName(cuisine, t) }) });
  $('place-cuisine').replaceChildren(
    ...cuisineSections(state.cuisines).flatMap(({ group, items }) =>
      group === 'other' ? items.map(cuisineOption) : [el('optgroup', { label: t(`cuisine.group.${group}`) }, items.map(cuisineOption))]),
  );
  // A deleted style: a hidden option keeps its id on save, with the text of `other`.
  if (place && isOrphan(place.cuisine, state.cuisines)) {
    $('place-cuisine').append(Object.assign(cuisineOption(cuisineOf(place.cuisine)), { value: place.cuisine, hidden: true }));
  }
  $('place-name').value = place?.name ?? '';
  $('place-cuisine').value = place?.cuisine ?? cuisineOf(null).id;
  $('place-area').value = place?.area ?? '';
  $('place-note').value = place?.note ?? '';
  $('location-link').value = '';
  fieldError('place-name', null);
  fieldError('location-link', null);
  setPreview(draft, null);
  Object.assign(draft, { tier: place?.tier ?? DEFAULT_TIER, rating: place?.rating ?? null, location: place?.location ?? null, photo: place?.photo ?? null, file: null });
  // Before the render, which hides the add button: the open keeps it as the control to go back to.
  openLayer($('place-sheet'), { close: closePlaceSheet, focus: $('place-name') });
  render();
};

export const closePlaceSheet = () => {
  setPreview(draft, null);
  ui.sheet = null;
  ui.editing = null;
  render();
  // After the render: the add button shows again only then.
  closeLayer($('place-sheet'));
};

// Opens the dish sheet of the open place: a new dish, or the dish `dishId` to edit (PLC-30).
export const openDishSheet = (dishId = null) => {
  const place = findPlace(state, ui.placeId);
  if (!place) return;
  const dish = place.dishes.find((other) => other.id === dishId) ?? null;
  ui.sheet = 'dish';
  ui.dishId = dish ? dish.id : null;
  $('dish-sheet-title').textContent = t(dish ? 'dish.editTitle' : 'dish.new');
  $('dish-name').value = dish?.name ?? '';
  $('dish-price').value = dish && dish.price !== null ? priceInput(dish.price) : '';
  $('dish-star').checked = dish?.star ?? false;
  $('dish-note').value = dish?.note ?? '';
  $('dish-delete').hidden = !dish;
  setPreview(dishDraft, null);
  Object.assign(dishDraft, { rating: dish?.rating ?? null, photo: dish?.photo ?? null });
  fieldError('dish-name', null);
  fieldError('dish-price', null);
  openLayer($('dish-sheet'), { close: closeDishSheet, focus: $('dish-name') });
  render();
};

export const closeDishSheet = () => {
  setPreview(dishDraft, null);
  ui.sheet = null;
  ui.dishId = null;
  render();
  closeLayer($('dish-sheet'));
};

// Deletes the dish of the sheet, with Undo in the toast (PLC-31). Its row closes first.
const removeDish = () => {
  const { placeId, dishId } = ui;
  const dish = findPlace(state, placeId)?.dishes.find((other) => other.id === dishId);
  closeDishSheet();
  if (!dish) return;
  collapse(shownRow('place-dishes', dishId), () => {
    if (!findPlace(state, placeId)?.dishes.some((other) => other.id === dishId)) {
      render();
      return;
    }
    apply(deleteDish(state, placeId, dishId), { undoText: t('toast.dishDeleted', { name: dish.name }) });
  });
};

const markRating = (form, rating) => {
  document.querySelectorAll(`#${form} [data-rating]`).forEach((button) => {
    const value = Number(button.dataset.rating);
    button.setAttribute('aria-pressed', String(rating !== null && value <= rating));
    button.setAttribute('aria-label', t('place.stars', { count: value }));
  });
};

const renderSheet = () => {
  $('place-sheet').hidden = ui.sheet !== 'place';
  $('dish-sheet').hidden = ui.sheet !== 'dish';
  document.querySelectorAll('#place-form [data-tier]').forEach((button) => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.tier) === draft.tier));
  });
  markRating('place-form', draft.rating);
  markRating('dish-form', dishDraft.rating);
  renderPhoto('place', draft);
  renderPhoto('dish', dishDraft);
  $('place-location').textContent = pairText(draft.location);
  $('location-clear').disabled = !draft.location;
  $('location-apply').disabled = !$('location-link').value.trim();
};

// Use my position: one read of the Geolocation API (PLC-28).
const locateHere = async () => {
  $('location-here').disabled = true;
  const result = await readPosition();
  $('location-here').disabled = false;
  // The sheet may have closed during the read: the answer is then for no field.
  if (ui.sheet !== 'place') return;
  if (result.error) {
    apply(result);
    return;
  }
  draft.location = result.location;
  render();
};

// Apply: the location of a pasted map link or pair. An error shows under the field (LOC-2).
const applyLink = () => {
  const result = parseLocation($('location-link').value);
  fieldError('location-link', result.error ?? null);
  if (result.error) {
    $('location-link').focus();
    return;
  }
  draft.location = result.location;
  $('location-link').value = '';
  renderSheet();
};

// A tap on the star of the current rating clears it.
const bindRating = (form, holder) => {
  document.querySelectorAll(`#${form} [data-rating]`).forEach((button) => {
    button.addEventListener('click', () => {
      const rating = Number(button.dataset.rating);
      holder.rating = holder.rating === rating ? null : rating;
      renderSheet();
    });
  });
};

export const renderPlace = () => {
  const place = ui.placeId === null ? null : findPlace(state, ui.placeId);
  if (!place) ui.placeId = null;
  // A dish sheet needs its place: an Undo of the place can take it away.
  if (!place && ui.sheet === 'dish') {
    ui.sheet = null;
    ui.dishId = null;
    closeLayer($('dish-sheet'));
  }
  // The pane shows the detail alone below 840px, and beside the list from 840px (LAY-3).
  if (place) $('explore').dataset.detail = '';
  else delete $('explore').dataset.detail;
  $('place-pick').hidden = Boolean(place);
  $('place-view').hidden = !place;
  if (place) {
    const photo = photoSrc(place.photo);
    $('place-hero').dataset.wheel = wheelOf(place.cuisine, state.cuisines);
    $('place-emoji').textContent = cuisineOf(place.cuisine, state.cuisines).emoji;
    $('place-photo').hidden = !photo;
    if (photo) $('place-photo').src = photo;
    else $('place-photo').removeAttribute('src');
    $('place-title').textContent = place.name;
    $('place-meta').textContent = metaOf(place);
    $('place-stats').replaceChildren(...stats(place, kmTo(place)));
    markFavorite($('place-fav'), place);
    $('place-delete').setAttribute('aria-label', t('place.deleteNamed', { name: place.name }));
    $('place-remark').textContent = place.note;
    $('place-note-card').hidden = !place.note;
    $('place-route').hidden = !place.location;
    if (place.location) $('place-route').href = routeUrl(place.location);
    else $('place-route').removeAttribute('href');
    $('place-dishes').replaceChildren(...sortDishes(place.dishes).map(dishRow));
    $('place-no-dishes').hidden = place.dishes.length > 0;
  }
  renderSheet();
};

export const bind = () => {
  $('place-veil').addEventListener('click', closePlaceSheet);
  $('place-close').addEventListener('click', closePlaceSheet);
  bindSheetDrag($('place-sheet'), { close: closePlaceSheet });
  // The detail has an entry of its own under Explore, so its Back is the Back of the browser (NAV-4).
  $('place-back').addEventListener('click', () => history.back());
  $('place-fav').addEventListener('click', () => flipFavorite(ui.placeId));
  $('place-edit').addEventListener('click', () => openPlaceSheet(ui.placeId));
  $('place-delete').addEventListener('click', () => removePlace(ui.placeId));
  $('dish-add').addEventListener('click', () => openDishSheet());
  document.querySelectorAll('#place-form [data-tier]').forEach((button) => {
    button.addEventListener('click', () => {
      draft.tier = Number(button.dataset.tier);
      renderSheet();
    });
  });
  bindRating('place-form', draft);
  bindRating('dish-form', dishDraft);
  $('location-here').addEventListener('click', locateHere);
  $('location-clear').addEventListener('click', () => {
    draft.location = null;
    renderSheet();
  });
  $('location-apply').addEventListener('click', applyLink);
  $('location-link').addEventListener('input', renderSheet);
  // Enter in the link applies it; it does not save the place.
  $('location-link').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    applyLink();
  });
  bindPhoto('place', draft);
  bindPhoto('dish', dishDraft);
  $('place-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!(await keepPhoto(draft, $('place-form'), 'place'))) return;
    const fields = {
      name: $('place-name').value,
      cuisine: $('place-cuisine').value,
      area: $('place-area').value,
      tier: draft.tier,
      rating: draft.rating,
      location: draft.location,
      note: $('place-note').value,
      photo: draft.photo,
    };
    const result = ui.editing ? editPlace(state, ui.editing, fields) : addPlace(state, fields);
    // A name error shows under the name; any other error goes to the toast.
    const nameError = result.error?.key.startsWith('error.name') ? result.error : null;
    fieldError('place-name', nameError);
    if (nameError) {
      $('place-name').focus();
      return;
    }
    if (!apply(result)) return;
    // UX PWA-5: the first new place asks the browser to keep the data, once a start.
    if (!ui.editing && !persistAsked) {
      persistAsked = true;
      navigator.storage?.persist?.().catch(() => {});
    }
    closePlaceSheet();
  });
  $('dish-veil').addEventListener('click', closeDishSheet);
  $('dish-close').addEventListener('click', closeDishSheet);
  bindSheetDrag($('dish-sheet'), { close: closeDishSheet });
  $('dish-delete').addEventListener('click', removeDish);
  $('dish-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!(await keepPhoto(dishDraft, $('dish-form'), 'dish'))) return;
    const typed = parsePrice($('dish-price').value);
    const fields = {
      name: $('dish-name').value,
      price: typed.error ? null : typed.cents,
      star: $('dish-star').checked,
      rating: dishDraft.rating,
      note: $('dish-note').value,
      photo: dishDraft.photo,
    };
    const result = ui.dishId ? editDish(state, ui.placeId, ui.dishId, fields) : addDish(state, ui.placeId, fields);
    // The name and the price errors show under their fields, both at once; focus goes to the first.
    fieldError('dish-name', result.error?.key.startsWith('error.dishName') ? result.error : null);
    fieldError('dish-price', typed.error ?? null);
    const invalid = ['dish-name', 'dish-price'].find((id) => $(id).hasAttribute('aria-invalid'));
    if (invalid) {
      $(invalid).focus();
      return;
    }
    if (apply(result)) closeDishSheet();
  });
};
