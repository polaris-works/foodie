import { direction, slideTo } from '#sections';
import { visibleSections } from '#modules';
import { formatRoute, parseRoute, routeFor } from '#router';
import { $, ui, off, state, render, scroller, guardClick } from '#ui/context';
import { checkVersion } from '#ui/update';
import { showNavButton } from '#ui/dust';

// Lets the content of the new section come in from the side that it is on in the navigation.
const enter = (way) => {
  scroller.classList.remove('enter-next', 'enter-previous');
  if (!way) return;
  // The read of the width starts the animation again when a change follows another one.
  void scroller.offsetWidth;
  scroller.classList.add(way > 0 ? 'enter-next' : 'enter-previous');
};

// The route that can show now: a section that is off or a place that left the doc falls back (NAV-4).
const settle = (route) => routeFor(route, { sections: visibleSections(off), placeIds: state.places.map((place) => place.id) });

// After a route change the focus goes to the heading of the view, or back to the card of the place
// that closed (NAV-5).
const moveFocus = (from) => {
  const card = from.placeId !== null && ui.placeId === null
    && [...$('place-list').children].find((row) => row.dataset.id === from.placeId)?.querySelector('.place-card-open');
  (card || $('title')).focus({ preventScroll: Boolean(card) });
};

const show = (route, { focus = true } = {}) => {
  const from = { view: ui.view, placeId: ui.placeId };
  const changed = route.view !== from.view;
  const way = direction(from.view, route.view, visibleSections(off));
  Object.assign(ui, route);
  if (changed) {
    ui.openId = null;
    scroller.scrollTop = 0;
  }
  render();
  if (changed) enter(way);
  if (changed && route.view === 'settings') checkVersion();
  if (focus) moveFocus(from);
};

// Shows `route` with its own history entry, or in place of the current one with `replace` (NAV-4).
export const go = (route, { replace = false } = {}) => {
  const next = settle(route);
  const hash = formatRoute(next.route);
  if (hash === location.hash) return;
  history[replace || next.replace ? 'replaceState' : 'pushState'](null, '', hash);
  show(next.route);
};

export const renderNav = () => {
  const sections = visibleSections(off);
  // A section of a module that went off, or a place that left the doc, replaces its entry.
  const { route, replace } = settle({ view: ui.view, placeId: ui.placeId });
  if (replace) {
    Object.assign(ui, route);
    history.replaceState(history.state, '', formatRoute(route));
  }
  document.querySelectorAll('.nav-item').forEach((item) => {
    showNavButton(item, sections.includes(item.dataset.view));
    if (item.dataset.view === ui.view) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
};

export const bind = () => {
  // A child of the content that shows later must not come in from a side.
  scroller.addEventListener('animationend', (event) => {
    if (event.animationName === 'enter') scroller.classList.remove('enter-next', 'enter-previous');
  });
  $('not-found-go').addEventListener('click', () => go({ view: 'explore', placeId: null }));
  // `#main` is no route: the skip link moves the focus and leaves the hash alone (UX NAV-13).
  document.querySelector('.skip-link').addEventListener('click', (event) => {
    event.preventDefault();
    scroller.tabIndex = -1;
    scroller.focus();
  });
  // The nav items are links to their routes: the browser adds the entry, popstate shows it.
  // Back and Forward show the route of their entry and add none.
  window.addEventListener('popstate', () => {
    const { route, replace } = settle(parseRoute(location.hash));
    if (replace) history.replaceState(history.state, '', formatRoute(route));
    show(route);
  });
  // A deep link keeps Explore under it, so that Back from it stays in the app. The first render
  // comes from the start of app.js and moves no focus.
  const start = settle(parseRoute(location.hash)).route;
  history.replaceState(null, '', '#/explore');
  if (formatRoute(start) !== '#/explore') history.pushState(null, '', formatRoute(start));
  Object.assign(ui, start);
  // A horizontal slide that starts out of the rows changes the section (NAV-2). A row keeps its
  // drag for its side actions, the filter chips keep theirs to scroll, and a text field keeps its
  // drag for the selection.
  let sectionSlide = null;
  document.addEventListener('pointerdown', (event) => {
    sectionSlide = null;
    if (!event.isPrimary || event.button !== 0 || ui.sheet !== null || ui.onboarding !== null) return;
    if (!event.target.closest('.app-header, main') || event.target.closest('.item-row-swipe, .filter-bar, input, textarea, select')) return;
    sectionSlide = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  });
  document.addEventListener('pointerup', (event) => {
    if (sectionSlide?.pointerId !== event.pointerId) return;
    const view = slideTo(ui.view, event.clientX - sectionSlide.x, event.clientY - sectionSlide.y, visibleSections(off));
    sectionSlide = null;
    if (!view) return;
    // The click that follows a slide must not press the button below the finger.
    guardClick();
    go({ view, placeId: null });
  });
  document.addEventListener('pointercancel', () => {
    sectionSlide = null;
  });
};
