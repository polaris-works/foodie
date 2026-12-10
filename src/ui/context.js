import { PLACES_KEY, emptyPlaces, normalizePlaces } from '#places';
import {
  loadDoc,
  saveDoc,
  loadLanguage,
  saveLanguage,
  loadHand,
  saveHand,
  loadTheme,
  saveTheme,
  loadModules,
  saveModules,
  loadOnboarded,
  loadFilters,
  saveFilters,
  hasStoredDoc,
} from '#storage';
import { normalizeFilters } from '#filters';
import { LANGUAGES, resolveLanguage, translator } from '#i18n';
import { shouldShow } from '#onboarding';
import { queueChanges } from '#sync';
import { toastTimeout } from '#toast';

// The values that the views share. A view reads them through the import, a live binding, and
// changes them only through the setters of this module.

export const CLICK_GUARD_MS = 350;
// Width of one swipe-action of a row, the same as in styles.css.
export const SIDE_BUTTON = 64;
export const DRAG_START = 10;
export const LEAVE_MS = 200;
// The wait for the service worker to load the new deploy.
export const REFRESH_MS = 15000;
// The wait for the deployed version: a weak network can leave the request open.
export const CHECK_MS = 8000;

export const $ = (id) => document.getElementById(id);

export const el = (tag, props = {}, children = []) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

export const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
})();

export const scroller = document.querySelector('main');

// The choice of the user, or null to follow the phone.
export let chosen = storage ? loadLanguage(storage, LANGUAGES) : null;
export let lang = resolveLanguage(navigator.languages, chosen);
export let t = translator(lang);
// The hand that holds the phone: `left` mirrors the controls, in styles.css.
export let hand = storage ? loadHand(storage) : 'right';
document.documentElement.dataset.hand = hand;

// The colours: `light` or `dark` override the phone, in styles.css; `system` follows it.
export let theme = storage ? loadTheme(storage) : 'system';
document.documentElement.dataset.theme = theme;

// The modules that the user turned off (MOD-2).
export let off = storage ? loadModules(storage) : [];
export const isOn = (id) => !off.includes(id);
export let navMotion = false;

// The text of a message of a pure module.
export const textOf = ({ key, params }) => t(key, params);

// The error line `<id>-error` under the field `id` (UX FORM-2): an error shows there with
// aria-invalid on the field; null clears both.
export const fieldError = (id, error) => {
  $(`${id}-error`).textContent = error ? textOf(error) : '';
  $(`${id}-error`).hidden = !error;
  if (error) $(id).setAttribute('aria-invalid', 'true');
  else $(id).removeAttribute('aria-invalid');
};

// Read before the doc. A stored doc, valid or not, means that the install is not new.
const firstStart = storage ? shouldShow({ seen: loadOnboarded(storage), hasState: hasStoredDoc(storage, PLACES_KEY) }) : false;

const DOC = { key: PLACES_KEY, normalize: normalizePlaces, empty: emptyPlaces };
export let state = storage ? loadDoc(storage, DOC) : emptyPlaces();

export const ui = {
  // The section in view.
  view: 'explore',
  // The place whose detail is open, or null.
  placeId: null,
  // The open sheet: `place`, `dish`, `filter` or `cuisine`, or null.
  sheet: null,
  // The part of the filter sheet in view: `price`, `distance`, `cuisine` or `maxPrice`.
  filter: null,
  // The place that the place sheet edits, or null for a new place.
  editing: null,
  // The dish that the dish sheet edits, or null for a new dish of the open place.
  dishId: null,
  // The search text of Explore. It is not stored.
  query: '',
  // What the roulette spins: `places` or `dishes` (RUL-1). It is not stored.
  mode: 'places',
  // The id of the last winner of the roulette, left out of the next spin (RUL-5), or null.
  lastWinner: null,
  // True while the wheel turns: the controls of the roulette are disabled.
  spinning: false,
  // The place card whose side actions are open, or null.
  openId: null,
  // Where the last swipe left its row, so that the next render moves the row from there.
  settleFrom: null,
  // The page of the walkthrough in view, or null while the walkthrough is closed.
  onboarding: firstStart ? 0 : null,
  // `running` is the version of the cached shell; `latest` is the deployed one.
  version: { running: null, latest: null, checking: false },
  // The install offer: `idle`, `available` or `installed` (INS-1).
  install: 'idle',
  // True once the update toast showed in this start (VER-18).
  updateOffered: false,
};

let toastTimer = null;
// The button of the toast: { label, run }, or null.
export let toastAction = null;

// `undo` is the doc to go back to; `action` is { label, run } for any other button.
export const showToast = (text, { undo = null, action = null } = {}) => {
  clearTimeout(toastTimer);
  toastAction = undo ? { label: t('toast.undo'), run: () => commit(undo) } : action;
  $('toast-text').textContent = text;
  $('toast-action').textContent = toastAction?.label ?? '';
  $('toast-action').hidden = !toastAction;
  $('toast-close').hidden = !toastAction;
  $('toast').hidden = false;
  const ms = toastTimeout({ undo, action });
  if (ms !== null) toastTimer = setTimeout(hideToast, ms);
};

export const hideToast = () => {
  clearTimeout(toastTimer);
  toastAction = null;
  $('toast').hidden = true;
};

// The render of the whole screen. app.js registers it, so that a view renders without importing app.js.
let renderer = () => {};
export const setRender = (fn) => {
  renderer = fn;
};
export const render = () => renderer();

// Called after each local change; ui/sync.js registers it (SYN-9).
let changed = () => {};
export const onChange = (fn) => {
  changed = fn;
};

// A local change goes to the outbox of the sync (SYN-5); a doc that the sync brings sets `queue: false`.
export const commit = (next, { queue = true } = {}) => {
  if (queue && storage) queueChanges(storage, state, next);
  state = next;
  const saved = storage !== null && saveDoc(storage, PLACES_KEY, state);
  render();
  if (queue) changed();
  return saved;
};

// Applies a pure operation. `undoText` makes the change reversible until the next change.
export const apply = (result, { undoText = null } = {}) => {
  if (result.error) {
    showToast(textOf(result.error));
    return false;
  }
  const previous = state;
  // An older Undo must never apply over this newer doc.
  hideToast();
  const saved = commit(result.state);
  if (!saved) showToast(t('error.notSaved'));
  else if (undoText) showToast(undoText, { undo: previous });
  return true;
};

// The click that follows a swipe or a slide must not press the button below the finger.
export let clickGuardUntil = 0;
export const guardClick = () => {
  clickGuardUntil = Date.now() + CLICK_GUARD_MS;
};

// With no storage a choice lasts until the app closes.
export const setLanguage = (code) => {
  chosen = code;
  if (storage) saveLanguage(storage, chosen);
  lang = resolveLanguage(navigator.languages, chosen);
  t = translator(lang);
};

export const setHand = (value) => {
  hand = value === 'left' ? 'left' : 'right';
  if (storage) saveHand(storage, hand);
  document.documentElement.dataset.hand = hand;
};

export const setTheme = (value) => {
  theme = ['light', 'dark'].includes(value) ? value : 'system';
  if (storage) saveTheme(storage, theme);
  document.documentElement.dataset.theme = theme;
};

export const setModules = (next) => {
  off = next;
  if (storage) saveModules(storage, off);
};

// The filters of Explore and the roulette, a preference of the device (PLC-15).
export let filters = storage ? loadFilters(storage) : normalizeFilters(null);
export const setFilters = (next) => {
  filters = normalizeFilters(next);
  if (storage) saveFilters(storage, filters);
};

// The last position fix, `{ location, at }`, or null. It lives in memory only (LOC-7).
export let fix = null;
export const setFix = (value) => {
  fix = value;
};

// Set by a switch of Modules, so that the render that follows animates the navigation (MOD-3).
export const setNavMotion = (on) => {
  navMotion = on;
};
