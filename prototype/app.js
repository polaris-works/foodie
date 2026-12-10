// Mock behaviour of the app: just enough to click through the design. No data is kept.
(() => {
  const PAGES = { explore: 'explore.html', roulette: 'roulette.html', settings: 'settings.html' };
  const go = (page) => { location.href = page + location.search; };

  // Sheets: each page holds every sheet in a hidden `.sheet-layer`; the veil, the head button or Escape closes it.
  const openSheet = (id) => {
    const layer = document.getElementById(id);
    if (!layer) return;
    layer.hidden = false;
    layer.querySelector('input')?.focus();
  };
  const closeSheets = () => document.querySelectorAll('.sheet-layer').forEach((layer) => { layer.hidden = true; });

  document.addEventListener('click', (event) => {
    if (event.target.matches('.sheet-veil') || event.target.closest('.sheet-head .button')) return closeSheets();
    const target = event.target.closest('button');
    if (!target) return;

    const view = target.dataset.view;
    if (view && PAGES[view]) return go(PAGES[view]);
    if (target.matches('.place-card-open, #roulette-open')) return go('explore--place.html');
    if (target.id === 'place-back') return go('explore.html');
    if (target.id === 'explore-spin') return go('roulette.html');
    if (target.matches('#fab, #explore-add, #place-edit')) return openSheet('place-sheet');
    if (target.matches('#dish-add, .dish-row-open')) return openSheet('dish-sheet');
    if (target.matches('.filter-chip[aria-haspopup]')) return openSheet('filter-sheet');
    if (target.matches('.filter-chip')) return target.setAttribute('aria-pressed', String(target.getAttribute('aria-pressed') !== 'true'));
    if (target.id === 'show-whatsnew') return openSheet('whatsnew-sheet');
    if (target.matches('.cuisine-row, #cuisine-add')) return openCuisine(target);
    if (target.matches('.emoji-pick')) return pickEmoji(target.textContent);
    if (target.id === 'cuisine-delete') return deleteCuisine();
  });

  // Cooking styles: the sheet edits a row or adds one; Delete closes it and offers Undo in the toast.
  const $ = (id) => document.getElementById(id);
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
    closeSheets();
  });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeSheets(); });
})();
