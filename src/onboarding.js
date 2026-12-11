// The pages of the walkthrough of the first start, in their order.
export const PAGES = ['places', 'filters', 'roulette', 'sample'];

// The walkthrough shows at the start of a new install only: no seen flag and no stored state.
export const shouldShow = ({ seen, hasState }) => !seen && !hasState;

// The index of the page after a move of `direction` (1, -1 or 0). It stays in the pages.
export const step = (index, direction) => Math.min(Math.max(index + direction, 0), PAGES.length - 1);

export const isLast = (index) => index === PAGES.length - 1;

// A key that starts with `#name` shows the icon `name` of the sprite, then the rest of its text.
const keyPart = (text) => {
  const match = text.match(/^#([a-z][\w-]*)(?: (.*))?$/s);
  return match ? { text: match[2] ?? '', key: true, icon: match[1] } : { text, key: true };
};

// The parts of a page text. A text between two backticks is a key, such as `↻` or `+`; a
// backtick with no pair stays in the text. A text between two `**` outside a key is bold: its
// parts, keys too, get `strong: true`. A `**` with no pair stays in the text.
export const textParts = (text) => {
  const pieces = text.split('`');
  // An even count of pieces means that the last backtick has no pair.
  const open = pieces.length % 2 === 0 ? pieces.splice(-2).join('`') : null;
  const raw = pieces.map((piece, index) => ({ text: piece, key: index % 2 === 1 }));
  if (open !== null) raw.push({ text: open, key: false });
  // The `**` marks of the plain text. With an odd count, the last one has no pair.
  const marks = raw.reduce((count, part) => count + (part.key ? 0 : part.text.split('**').length - 1), 0);
  let paired = marks - (marks % 2);
  let strong = false;
  const parts = raw.flatMap((part) => {
    if (part.key) return [{ ...part, strong }];
    return part.text.split('**').map((piece, index) => {
      if (index === 0) return { text: piece, key: false, strong };
      if (paired === 0) return { text: `**${piece}`, key: false, strong };
      paired -= 1;
      strong = !strong;
      return { text: piece, key: false, strong };
    });
  });
  return parts
    .filter((part) => part.text)
    .reduce((joined, part) => {
      const last = joined.at(-1);
      if (last && !last.key && !part.key && Boolean(last.strong) === part.strong) last.text += part.text;
      else {
        const next = part.key ? keyPart(part.text) : { text: part.text, key: false };
        joined.push(part.strong ? { ...next, strong: true } : next);
      }
      return joined;
    }, []);
};

// ONB-5: the sample places, with fixed ids so that a sample place is known (ONB-6). Each entry is
// `key cuisine tier`, then its dishes as `key price` in cents; the first dish is the star.
const SAMPLE = [
  ['luna pizza 1', 'margherita 950', 'fourCheese 1250'],
  ['ramen ramen 2', 'tonkotsu 1350', 'gyoza 650'],
  ['taco mexican 1', 'pastor 890', 'guacamole 750'],
  ['bowl healthy 2', 'quinoa 1190', 'hummus 690'],
  ['oliva tapas 2', 'bravas 590', 'croquetas 790'],
  ['sora sushi 3', 'sushiSet 2200', 'miso 450'],
  ['brasa grill 4', 'ribeye 3200', 'vegetables 1400'],
  ['dulce dessert 1', 'cheesecake 550', 'churros 450'],
];

export const SAMPLE_PREFIX = 'sample-';

export const isSample = (place) => place.id.startsWith(SAMPLE_PREFIX);

export const hasSample = (state) => state.places.some(isSample);

// ONB-4: the sample is offered only to a doc with no places.
export const offersSample = (state) => state.places.length === 0;

// The sample places, named by `t` in the language of the screen, in the order of SAMPLE.
export const samplePlaces = (t, now = new Date()) =>
  SAMPLE.map(([head, ...dishes]) => {
    const [key, cuisine, tier] = head.split(' ');
    return {
      id: `${SAMPLE_PREFIX}${key}`,
      name: t(`sample.${key}`),
      cuisine,
      area: '',
      tier: Number(tier),
      location: null,
      favorite: false,
      rating: null,
      note: '',
      photo: null,
      dishes: dishes.map((dish, index) => {
        const [name, price] = dish.split(' ');
        return { id: `${SAMPLE_PREFIX}${name}`, name: t(`sample.${name}`), price: Number(price), star: index === 0, rating: null, note: '' };
      }),
      created: now.toISOString(),
    };
  });

// Adds the sample places before the places that exist; a sample id already in the doc is left out.
export const addSample = (state, t, now = new Date()) => {
  const ids = new Set(state.places.map((place) => place.id));
  const added = samplePlaces(t, now).filter((place) => !ids.has(place.id));
  return { state: added.length ? { ...state, places: [...added, ...state.places] } : state };
};

// ONB-6: deletes every sample place and keeps the others.
export const deleteSample = (state) => ({ state: { ...state, places: state.places.filter((place) => !isSample(place)) } });
