import { SECTIONS } from '#sections';

// The address of each view (NAV-3): `#/explore`, `#/roulette`, `#/settings`, and `#/place/<id>`
// for the detail of a place in Explore. Any other address is the `not-found` view.
const NOT_FOUND = { view: 'not-found', placeId: null };

export const parseRoute = (hash) => {
  const [view, ...rest] = hash.replace(/^#\/?/, '').split('/');
  if (view === '' && rest.length === 0) return { view: 'explore', placeId: null };
  if (view === 'place' && rest.length === 1 && rest[0] !== '') {
    try {
      return { view: 'explore', placeId: decodeURIComponent(rest[0]) };
    } catch {
      return NOT_FOUND;
    }
  }
  return rest.length === 0 && SECTIONS.includes(view) ? { view, placeId: null } : NOT_FOUND;
};

export const formatRoute = ({ view, placeId }) => (placeId === null ? `#/${view}` : `#/place/${encodeURIComponent(placeId)}`);

// The route to show for `route`: a section that is off goes to the first one that is on, and a
// place that is not in the doc closes. A changed route replaces its history entry (NAV-4).
export const routeFor = (route, { sections, placeIds }) => {
  if (route.view !== 'not-found' && !sections.includes(route.view)) return { route: { view: sections[0], placeId: null }, replace: true };
  if (route.placeId !== null && !placeIds.includes(route.placeId)) return { route: { view: route.view, placeId: null }, replace: true };
  return { route, replace: false };
};
