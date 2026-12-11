import { cuisineOf, cuisineName, cuisineSections } from '#cuisines';
import { DISTANCES, DEFAULT_FILTERS, distanceChip, knownCuisines } from '#filters';
import { parsePrice } from '#dishes';
import { bindSheetDrag } from '#ds/sheet';
import { $, el, ui, t, state, filters, setFilters, apply, render, fieldError } from '#ui/context';
import { icon } from '#ui/controls';
import { price, priceInput } from '#ui/place';
import { readPosition, currentFix, silentFix } from '#ui/position';
import { openLayer, closeLayer } from '#ui/layer';

// The filter chips of Explore and the roulette, and the filter sheet that a chip opens (PLC-32 to
// PLC-36). The chips of both sections share the filters of ui/context.js.

// The read of the distance chip: `reading` during a read, `error` after a read that failed, else null.
let reading = null;
// The number of the last distance pick, so that the answer of an older read is ignored.
let lastPick = 0;

const sameTiers = (tiers) => tiers[0] === DEFAULT_FILTERS.tiers[0] && tiers[1] === DEFAULT_FILTERS.tiers[1];

const priceLabel = ([from, to]) => {
  if (sameTiers([from, to])) return t('filter.price');
  if (from === to) return t(`tier.${from}`);
  return t('filter.tiers', { from: t(`tier.${from}`), to: t(`tier.${to}`) });
};

// Only the ids of the doc count: a stored id of a deleted style is ignored (PLC-34).
const cuisineLabel = (ids) => {
  if (ids.length === 0) return t('filter.cuisine');
  if (ids.length > 1) return t('filter.cuisines', { count: ids.length });
  const cuisine = cuisineOf(ids[0], state.cuisines);
  return t('place.cuisineOption', { emoji: cuisine.emoji, name: cuisineName(cuisine, t) });
};

// The distance chip: pressed exactly when the distance filters (LOC-9).
const distanceMarks = () => {
  const { key, params, pressed, state } = distanceChip({ km: filters.km, fresh: currentFix() !== null, reading });
  return { text: t(key, params), pressed, state };
};

const chip = (name, { text, pressed, state = null, sheet = true, glyph = null }) => {
  const node = el('button', { className: 'chip filter-chip', type: 'button' }, [...(glyph ? [icon(glyph, 'small')] : []), el('span', { textContent: text })]);
  node.dataset.filter = name;
  node.setAttribute('aria-pressed', String(pressed));
  if (sheet) node.setAttribute('aria-haspopup', 'dialog');
  if (state) node.dataset.state = state;
  node.addEventListener('click', () => (sheet ? openFilterSheet(name) : flipFavorites()));
  return node;
};

// The chips in `container`. `dishes` mode adds Max price, after Price.
export const renderChips = (container, { mode = 'places' } = {}) => {
  const focused = container.contains(document.activeElement) ? document.activeElement.dataset.filter : null;
  const cuisines = knownCuisines(filters.cuisines, state.cuisines);
  const chips = [
    chip('price', { text: priceLabel(filters.tiers), pressed: !sameTiers(filters.tiers) }),
    ...(mode === 'dishes'
      ? [chip('maxPrice', { text: filters.maxPrice === null ? t('filter.maxPrice') : t('filter.upTo', { price: price(filters.maxPrice) }), pressed: filters.maxPrice !== null })]
      : []),
    chip('distance', { ...distanceMarks(), glyph: 'pin' }),
    chip('favorites', { text: t('filter.favorites'), pressed: filters.favorites, sheet: false, glyph: 'heart' }),
    chip('cuisine', { text: cuisineLabel(cuisines), pressed: cuisines.length > 0 }),
  ];
  container.replaceChildren(...chips);
  // A render must not take the focus from the chip that the user pressed.
  if (focused) chips.find((node) => node.dataset.filter === focused)?.focus();
};

const flipFavorites = () => {
  setFilters({ ...filters, favorites: !filters.favorites });
  render();
};

// A read of the position after a pick (LOC-9); its failure shows on the chip and in the toast.
const pickDistance = async (km) => {
  lastPick += 1;
  const pick = lastPick;
  if (km === null) {
    reading = null;
    setFilters({ ...filters, km: null });
    render();
    return;
  }
  reading = 'reading';
  render();
  const result = await readPosition();
  // A newer pick owns the chip now.
  if (pick !== lastPick) return;
  if (result.error) {
    reading = 'error';
    render();
    apply(result);
    return;
  }
  reading = null;
  setFilters({ ...filters, km });
  render();
};

// At the open of Explore or the roulette: a read with no prompt (LOC-8). A new fix renders again.
export const refreshFix = async () => {
  const before = currentFix();
  await silentFix();
  if (currentFix() === before) return;
  // A new fix answers an old failure; a read in progress keeps its state.
  if (reading === 'error') reading = null;
  render();
};

export const openFilterSheet = (name) => {
  ui.sheet = 'filter';
  ui.filter = name;
  $('filter-sheet-title').textContent = t(`filter.${name}`);
  if (name === 'maxPrice') $('filter-max-input').value = filters.maxPrice === null ? '' : priceInput(filters.maxPrice);
  fieldError('filter-max-input', null);
  render();
  openLayer($('filter-sheet'), { close: closeFilterSheet, focus: $(name === 'maxPrice' ? 'filter-max-input' : 'filter-close') });
};

export const closeFilterSheet = () => {
  if (ui.sheet !== 'filter') return;
  ui.sheet = null;
  ui.filter = null;
  // Before the render: the chip that has the focus back keeps it through the render of the chips.
  closeLayer($('filter-sheet'));
  render();
};

const option = (text, pressed, run) => {
  const node = el('button', { className: 'chip', type: 'button', textContent: text, onclick: run });
  node.setAttribute('aria-pressed', String(pressed));
  return node;
};

const markTiers = () => {
  const [from, to] = filters.tiers;
  const range = document.querySelector('#filter-price .filter-range');
  range.style.setProperty('--from', from);
  range.style.setProperty('--to', to);
  for (const [input, tier] of [[$('filter-from'), from], [$('filter-to'), to]]) {
    input.value = tier;
    input.setAttribute('aria-valuetext', t(`tier.${tier}`));
  }
  range.querySelector('output').textContent = from === to ? t(`tier.${from}`) : t('filter.tiers', { from: t(`tier.${from}`), to: t(`tier.${to}`) });
};

// The stops of the distance slider: DISTANCES, then Any (null) at the right end.
const KM_STOPS = [...DISTANCES, null];
const kmName = (km) => (km === null ? t('filter.any') : t('filter.within', { km }));

const markDistance = () => {
  const range = document.querySelector('#filter-distance .filter-range');
  range.querySelector('.filter-range-ticks').replaceChildren(...KM_STOPS.map((km) => el('span', { textContent: kmName(km) })));
  // During a read the thumb stays where it was let go; a failed read renders it back to `km`.
  if (reading === 'reading') return;
  const stop = KM_STOPS.indexOf(filters.km) + 1;
  const input = $('filter-km');
  input.value = stop;
  input.setAttribute('aria-valuetext', kmName(filters.km));
  range.style.setProperty('--to', stop);
  range.querySelector('output').textContent = kmName(filters.km);
};

// The part of the filter sheet of each chip that opens it.
const PARTS = { price: 'filter-price', distance: 'filter-distance', cuisine: 'filter-cuisine', maxPrice: 'filter-max' };

export const renderFilterSheet = () => {
  const open = ui.sheet === 'filter';
  $('filter-sheet').hidden = !open;
  if (!open) return;
  for (const [name, id] of Object.entries(PARTS)) $(id).hidden = ui.filter !== name;
  // Distance has Any among its choices; the other parts clear in the foot.
  $('filter-clear').hidden = ui.filter === 'distance';
  if (ui.filter === 'price') markTiers();
  if (ui.filter === 'distance') markDistance();
  if (ui.filter === 'cuisine') {
    const chips = (items) => el('div', { className: 'cluster' }, items.map((cuisine) =>
      option(t('place.cuisineOption', { emoji: cuisine.emoji, name: cuisineName(cuisine, t) }), filters.cuisines.includes(cuisine.id), () => {
        const { id } = cuisine;
        const cuisines = filters.cuisines.includes(id) ? filters.cuisines.filter((other) => other !== id) : [...filters.cuisines, id];
        setFilters({ ...filters, cuisines });
        render();
      })));
    $('filter-cuisine').replaceChildren(
      ...cuisineSections(state.cuisines).map(({ group, items }) => {
        if (group === 'other') return chips(items);
        const section = el('section', { className: 'filter-group' }, [
          el('h3', { id: `filter-group-${group}`, className: 'filter-group-head', textContent: t(`cuisine.group.${group}`) }),
          chips(items),
        ]);
        section.setAttribute('aria-labelledby', `filter-group-${group}`);
        return section;
      }),
    );
  }
};

const clearFilter = () => {
  const name = ui.filter;
  if (name === 'price') setFilters({ ...filters, tiers: DEFAULT_FILTERS.tiers });
  if (name === 'cuisine') setFilters({ ...filters, cuisines: [] });
  if (name === 'maxPrice') {
    setFilters({ ...filters, maxPrice: null });
    $('filter-max-input').value = '';
  }
  render();
};

export const bind = () => {
  $('filter-veil').addEventListener('click', closeFilterSheet);
  $('filter-close').addEventListener('click', closeFilterSheet);
  bindSheetDrag($('filter-sheet'), { close: closeFilterSheet });
  $('filter-clear').addEventListener('click', clearFilter);
  // Distance: the fill and the value follow the thumb; the read waits for its release (change).
  $('filter-km').addEventListener('input', (event) => {
    const km = KM_STOPS[event.target.value - 1];
    event.target.setAttribute('aria-valuetext', kmName(km));
    event.target.closest('.filter-range').style.setProperty('--to', event.target.value);
    $('filter-distance').querySelector('output').textContent = kmName(km);
  });
  $('filter-km').addEventListener('change', (event) => pickDistance(KM_STOPS[event.target.value - 1]));
  // A thumb that passes the other one pushes it along.
  $('filter-from').addEventListener('input', (event) => {
    const from = Number(event.target.value);
    setFilters({ ...filters, tiers: [from, Math.max(from, filters.tiers[1])] });
    render();
  });
  $('filter-to').addEventListener('input', (event) => {
    const to = Number(event.target.value);
    setFilters({ ...filters, tiers: [Math.min(to, filters.tiers[0]), to] });
    render();
  });
  $('filter-max').addEventListener('submit', (event) => {
    event.preventDefault();
    const typed = parsePrice($('filter-max-input').value);
    fieldError('filter-max-input', typed.error ?? null);
    if (typed.error) {
      $('filter-max-input').focus();
      return;
    }
    setFilters({ ...filters, maxPrice: typed.cents });
    closeFilterSheet();
  });
};
