import { normalizePlaces, mergePlaces, addCuisine, editCuisine, deleteCuisine } from '#places';
import { CUISINES } from '#cuisines';
import { bindSheetDrag } from '#ds/sheet';
import { exportJson, exportFilename, importJson, resetAll } from '#storage';
import { LANGUAGES, LANGUAGE_NAMES } from '#i18n';
import { switchModule } from '#modules';
import {
  $,
  el,
  state,
  storage,
  t,
  lang,
  chosen,
  hand,
  theme,
  off,
  isOn,
  textOf,
  showToast,
  apply,
  render,
  ui,
  setLanguage,
  setHand,
  setTheme,
  setModules,
  setNavMotion,
} from '#ui/context';
import { runUpdate } from '#ui/update';
import { renderOnboarding } from '#ui/onboarding';
import { signedIn } from '#ui/account';
import { dropPhotos } from '#ui/photos';
import { openLayer, closeLayer } from '#ui/layer';

// The value of a row of Preferences is the text of the option that its select has.
const renderValues = () => {
  for (const id of ['language', 'hand', 'theme']) {
    $(`${id}-value`).textContent = $(id).selectedOptions[0]?.textContent ?? '';
  }
};

// Writes the fixed text of the page, then the text that a render builds.
export const applyLanguage = () => {
  document.documentElement.lang = lang;
  // The worker answers the manifest in this language (SW-13).
  const text = { type: 'manifest', lang, name: t('app.title'), description: t('app.description') };
  navigator.serviceWorker?.ready.then((registration) => registration.active?.postMessage(text)).catch(() => {});
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-attr]').forEach((node) => {
    node.dataset.i18nAttr.split(',').forEach((pair) => {
      const [name, key] = pair.split(':');
      node.setAttribute(name, t(key));
    });
  });
  const option = (value, text) => el('option', { value, textContent: text, selected: value === (chosen ?? '') });
  $('language').replaceChildren(
    option('', t('settings.automatic')),
    ...LANGUAGES.map((code) => option(code, LANGUAGE_NAMES[code])),
  );
  const handOption = (value, key) => el('option', { value, textContent: t(key), selected: value === hand });
  $('hand').replaceChildren(handOption('right', 'settings.handRight'), handOption('left', 'settings.handLeft'));
  const themeOption = (value, key) => el('option', { value, textContent: t(key), selected: value === theme });
  $('theme').replaceChildren(
    themeOption('system', 'settings.automatic'),
    themeOption('light', 'settings.themeLight'),
    themeOption('dark', 'settings.themeDark'),
  );
  document.querySelectorAll('[data-module]').forEach((box) => {
    box.checked = isOn(box.dataset.module);
  });
  renderValues();
  render();
  renderOnboarding();
};

// SET-3: the cooking styles of the user, inline in Settings, oldest first (PLC-38).
let styleId = null;
// The food emoji of the grid of the style sheet.
const EMOJI = [...'🍕🍔🌮🌯🥙🍣🍜🍝🥘🍲🍛🥗🥪🥖🥐🥞🧇🍳🥓🍗🥩🍤🦐🦞🐟🍱🥟🥡🍙🫕🧆🥮🍰🍩🍪🍦🧁☕🧋🍷🍺🍹🥤🚚🌿'];

export const renderCuisines = () => {
  const row = (style) =>
    el('button', { className: 'settings-row cuisine-row', type: 'button', onclick: () => openCuisineSheet(style.id) }, [
      el('span', { className: 'cuisine-emoji', ariaHidden: 'true', textContent: style.emoji }),
      el('span', { className: 'settings-row-label', textContent: style.name }),
      el('span', { className: 'chevron', ariaHidden: 'true', textContent: '›' }),
    ]);
  const empty = el('p', { className: 'settings-row cuisine-empty', textContent: t('cuisine.empty') });
  const add = el('button', { id: 'cuisine-add', className: 'settings-row', type: 'button', onclick: () => openCuisineSheet() }, [
    el('span', { className: 'settings-row-label', textContent: t('cuisine.add') }),
    el('span', { className: 'chevron', ariaHidden: 'true', textContent: '›' }),
  ]);
  $('cuisine-list').replaceChildren(...(state.cuisines.length ? state.cuisines.map(row) : [empty]), add);
  $('cuisine-sheet').hidden = ui.sheet !== 'cuisine';
};

// The pressed emoji of the grid is the one in the field.
const markEmoji = () => {
  const emoji = $('cuisine-emoji').value.trim();
  document.querySelectorAll('#emoji-grid .emoji-pick').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.textContent === emoji));
  });
};

// An error of PLC-39 shows under its field, and the sheet stays open.
const showStyleError = (error) => {
  const field = error?.key === 'error.cuisineEmojiRequired' ? 'emoji' : 'name';
  for (const id of ['name', 'emoji']) {
    const shown = Boolean(error) && id === field;
    $(`cuisine-${id}-error`).textContent = shown ? textOf(error) : '';
    $(`cuisine-${id}-error`).hidden = !shown;
    if (shown) $(`cuisine-${id}`).setAttribute('aria-invalid', 'true');
    else $(`cuisine-${id}`).removeAttribute('aria-invalid');
  }
};

export const openCuisineSheet = (id = null) => {
  const style = state.cuisines.find((other) => other.id === id) ?? null;
  styleId = style?.id ?? null;
  ui.sheet = 'cuisine';
  $('cuisine-sheet-title').textContent = t(style ? 'cuisine.editTitle' : 'cuisine.newTitle');
  $('cuisine-delete').hidden = !style;
  $('cuisine-name').value = style?.name ?? '';
  $('cuisine-emoji').value = style?.emoji ?? '';
  markEmoji();
  showStyleError(null);
  openLayer($('cuisine-sheet'), { close: closeCuisineSheet, focus: $('cuisine-name') });
  render();
};

export const closeCuisineSheet = () => {
  ui.sheet = null;
  styleId = null;
  render();
  closeLayer($('cuisine-sheet'));
};

const saveStyle = () => {
  const fields = { name: $('cuisine-name').value, emoji: $('cuisine-emoji').value };
  const names = CUISINES.map((cuisine) => t(`cuisine.${cuisine.id}`));
  const result = styleId ? editCuisine(state, styleId, fields, names) : addCuisine(state, fields, names);
  // A style that a sync deleted meanwhile: the toast says so and the sheet closes.
  if (result.error && result.error.key !== 'error.cuisineMissing') {
    showStyleError(result.error);
    return;
  }
  apply(result);
  closeCuisineSheet();
};

// Delete closes the sheet; the toast offers Undo for 5 seconds (PLC-40, as PLC-8).
const removeStyle = () => {
  const style = state.cuisines.find((other) => other.id === styleId);
  closeCuisineSheet();
  if (style) apply(deleteCuisine(state, style.id), { undoText: t('toast.cuisineDeleted', { name: style.name }) });
};

const download = (filename, text) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  el('a', { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const bind = () => {
  $('cuisine-veil').addEventListener('click', closeCuisineSheet);
  $('cuisine-close').addEventListener('click', closeCuisineSheet);
  bindSheetDrag($('cuisine-sheet'), { close: closeCuisineSheet });
  $('cuisine-delete').addEventListener('click', removeStyle);
  $('emoji-grid').replaceChildren(...EMOJI.map((emoji) => el('button', { className: 'emoji-pick', type: 'button', textContent: emoji })));
  $('emoji-grid').addEventListener('click', (event) => {
    const pick = event.target.closest('.emoji-pick');
    if (!pick) return;
    $('cuisine-emoji').value = pick.textContent;
    markEmoji();
  });
  $('cuisine-emoji').addEventListener('input', markEmoji);
  $('cuisine-form').addEventListener('submit', (event) => {
    event.preventDefault();
    saveStyle();
  });
  $('export').addEventListener('click', () => {
    download(exportFilename(new Date()), exportJson(state));
  });
  $('import').addEventListener('click', () => $('import-file').click());
  // SET-2: the app starts again as a new install, with the walkthrough. With no storage the data is
  // only in memory, so the reload alone clears it. The session key goes too, so a signed-in device
  // opens Sign in.
  $('reset').addEventListener('click', async () => {
    if (!window.confirm(t(signedIn() ? 'reset.confirmLocal' : 'reset.confirm'))) return;
    if (storage && !resetAll(storage)) {
      showToast(t('error.resetFailed'));
      return;
    }
    await dropPhotos();
    location.reload();
  });
  $('language').addEventListener('change', (event) => {
    setLanguage(event.target.value || null);
    applyLanguage();
  });
  $('hand').addEventListener('change', (event) => setHand(event.target.value));
  $('theme').addEventListener('change', (event) => setTheme(event.target.value));
  for (const id of ['hand', 'theme']) $(id).addEventListener('change', renderValues);
  document.querySelectorAll('[data-module]').forEach((box) => {
    box.addEventListener('change', () => {
      setModules(switchModule(off, box.dataset.module, box.checked));
      setNavMotion(true);
      render();
      setNavMotion(false);
    });
  });
  $('update').addEventListener('click', () => runUpdate($('update')));
  $('import-file').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    const result = importJson(await file.text(), normalizePlaces);
    if (result.error) {
      showToast(textOf(result.error));
      return;
    }
    const places = t('places.count', { count: result.state.places.length });
    // PLC-27: signed in, the import adds and updates and deletes nothing, so no tombstone syncs.
    const merge = signedIn();
    if (!window.confirm(t(merge ? 'import.confirmMerge' : 'import.confirm', { places }))) return;
    apply(merge ? mergePlaces(state, result.state) : result, { undoText: t('toast.imported') });
  });
};
