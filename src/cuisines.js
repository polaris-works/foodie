// The kinds of food of a place, ordered by group. The text of each is the catalog key `cuisine.<id>`.
export const GROUPS = ['origin', 'dish', 'diet', 'moment', 'other'];

const LIST = {
  origin: 'spanish 🥘, tapas 🍤, mexican 🌮, japanese 🍣, italian 🍝, asian 🥢, indian 🍛, peruvian 🐟, mediterranean 🫒, american 🍟, chinese 🥡, thai 🥥, vietnamese 🍲, korean 🍚, taiwanese 🧋, arabic 🧆, moroccan 🫖, greek 🍢, latin 🥭, venezuelan 🫓, texmex 🌯, grill 🥩, gourmet 🍷, international 🌍',
  dish: 'pizza 🍕, burger 🍔, kebab 🥙, sushi 🍱, poke 🐠, ramen 🍜, chicken 🍗, sandwiches 🥖, seafood 🦞, bakery 🥐',
  diet: 'vegetarian 🥗, healthy 🥑, vegan 🌱, glutenfree 🌾, halal ☪️',
  moment: 'cafe ☕, dessert 🍰, breakfast 🍳, snacks 🍿, icecream 🍨',
  other: 'other 🍽️',
};

export const CUISINES = GROUPS.flatMap((group) =>
  LIST[group].split(', ').map((item) => {
    const [id, emoji] = item.split(' ');
    return { id, emoji, group };
  }));

const OTHER = CUISINES.at(-1);

// A custom style id: `c-` and a uuid.
export const isCustomId = (id) => typeof id === 'string' && /^c-[0-9a-f-]{36}$/.test(id);

// The entry of an id: a built-in, then a custom style `{ id, emoji, name }`, else `other`.
export const cuisineOf = (id, custom = []) =>
  CUISINES.find((cuisine) => cuisine.id === id) ?? custom.find((style) => style.id === id) ?? OTHER;

export const cuisineName = (entry, t) => entry.name ?? t(`cuisine.${entry.id}`);

// The tile colour 1..4: a built-in by its place in CUISINES, a custom style by a hash of its id.
export const wheelIndex = (id, custom = []) => {
  const entry = cuisineOf(id, custom);
  const index = CUISINES.indexOf(entry);
  if (index >= 0) return (index % 4) + 1;
  let hash = 0;
  for (const char of entry.id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return (hash % 4) + 1;
};

// The sections of a cuisine picker: My styles (only with a style), the built-in groups, `other` last.
export const cuisineSections = (custom = []) => [
  ...(custom.length ? [{ group: 'mine', items: custom }] : []),
  ...GROUPS.map((group) => ({ group, items: CUISINES.filter((cuisine) => cuisine.group === group) })),
];

// An id that no built-in and no style of `custom` resolves: a place keeps it, the pickers show it as `other`.
export const isOrphan = (id, custom = []) => cuisineOf(id, custom).id !== id;
