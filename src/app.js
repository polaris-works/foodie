import { $, ui, storage, t, setRender, showToast, hideToast, toastAction, clickGuardUntil } from '#ui/context';
import { bind as bindNav, renderNav } from '#ui/nav';
import { bind as bindExplore, renderExplore } from '#ui/explore';
import { bind as bindPlace, renderPlace } from '#ui/place';
import { bind as bindFilters, renderFilterSheet } from '#ui/filters';
import { bind as bindRoulette, renderRoulette } from '#ui/roulette';
import { bind as bindSettings, applyLanguage, renderCuisines, renderHelp } from '#ui/settings';
import { bind as bindInstall, renderInstall } from '#ui/install';
import { readVersion, renderVersion, offerUpdate } from '#ui/update';
import { bind as bindOnboarding, closeOnboarding, turnOnboarding } from '#ui/onboarding';
import { bind as bindWhatsNew, startWhatsNew } from '#ui/whatsnew';
import { bind as bindAccount, renderAccount, startAccount, goOnline, isAccountOpen } from '#ui/account';
import { bind as bindSync, syncNow } from '#ui/sync';
import { readOAuthReturn } from '#session';
import { takeOfflineReady } from '#storage';

// The return of the Google sign-in (ACC-4): `code`, `state` and `error` leave the URL at once.
const returnUrl = new URL(location.href);
const { oauth, clean } = readOAuthReturn(returnUrl);
if (oauth) history.replaceState(history.state, '', clean);

const renderAll = () => {
  renderNav();
  const heading = t(ui.view === 'not-found' ? 'notFound.title' : `nav.${ui.view}`);
  $('title').textContent = heading;
  $('not-found').hidden = ui.view !== 'not-found';
  renderExplore();
  renderPlace();
  // The tab and the history list name the view, or the open place (NAV-5).
  document.title = `${ui.placeId === null ? heading : $('place-title').textContent} - ${t('app.title')}`;
  renderFilterSheet();
  renderRoulette();
  $('settings').hidden = ui.view !== 'settings';
  renderCuisines();
  renderHelp();
  renderVersion();
  renderInstall();
  renderAccount();
};
setRender(renderAll);

bindNav();
bindExplore();
bindPlace();
bindFilters();
bindRoulette();
bindSettings();
bindInstall();
bindOnboarding();
bindWhatsNew();
bindAccount();
bindSync();

document.addEventListener(
  'click',
  (event) => {
    if (Date.now() >= clickGuardUntil) return;
    event.preventDefault();
    event.stopPropagation();
  },
  true,
);

document.addEventListener('keydown', (event) => {
  // A modal layer answers its own keys first (LYR-1). The account screens cover the walkthrough too.
  if (isAccountOpen()) return;
  if (ui.onboarding !== null) {
    if (event.key === 'Escape') closeOnboarding();
    else if (event.key === 'ArrowRight') turnOnboarding(1);
    else if (event.key === 'ArrowLeft') turnOnboarding(-1);
    return;
  }
  if (event.key === 'Escape' && ui.placeId !== null) history.back();
});

$('toast-action').addEventListener('click', () => {
  const action = toastAction;
  hideToast();
  action?.run();
});
$('toast-close').addEventListener('click', hideToast);

applyLanguage();
if (ui.onboarding !== null) $('onboarding-next').focus();
startAccount(oauth ? returnUrl : null);
syncNow();
window.addEventListener('online', () => {
  goOnline();
  renderAll();
});
window.addEventListener('offline', renderAll);
// SW-14: the first worker to take control of a profile with none says that the app works offline.
if (navigator.serviceWorker && !navigator.serviceWorker.controller) {
  navigator.serviceWorker.addEventListener(
    'controllerchange',
    () => {
      if (storage && takeOfflineReady(storage)) showToast(t('toast.offlineReady'));
    },
    { once: true },
  );
}
if (!storage) showToast(t('error.noStorage'));
navigator.serviceWorker?.register('./sw.js').catch(() => {});
// Read once at the start: the worker answers from the cache, then stores the file of the next deploy.
readVersion('./version.json').then((running) => {
  ui.version.running = running;
  renderVersion();
  startWhatsNew(running);
  navigator.serviceWorker?.ready.then(offerUpdate).catch(() => {});
});
