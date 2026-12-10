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
  });
  document.addEventListener('submit', (event) => { event.preventDefault(); closeSheets(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeSheets(); });
})();
