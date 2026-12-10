import { validPlace, cleanPlace, validDish, cleanDish, validCuisine, cleanCuisine } from '#places';

// The sync records of the places doc (SYN-1 to SYN-3). Pure: the foodie API imports it too.
export const RECORD_KINDS = ['place', 'dish', 'cuisine'];
export const SCHEMA_VERSION = 2;

const isObject = (value) => typeof value === 'object' && value !== null;
const isText = (value) => typeof value === 'string' && value.trim() !== '';
const isPrice = (value) => value === null || (Number.isInteger(value) && value >= 0);

const placeData = ({ dishes, ...rest }) => rest;

// A dish key holds its place id: PLC-3 lets two places hold the same dish id.
export const recordKey = (kind, data) => (kind === 'dish' ? `${data.placeId}/${data.id}` : data.id);

export const toRecords = (place) => [
  { kind: 'place', key: place.id, data: placeData(place) },
  ...place.dishes.map((dish) => {
    const data = { ...dish, placeId: place.id };
    return { kind: 'dish', key: recordKey('dish', data), data };
  }),
];

export const toCuisineRecords = (doc) => doc.cuisines.map((style) => ({ kind: 'cuisine', key: style.id, data: style }));

const required = (data, names) => names.filter((field) => !isText(data[field])).map((field) => ({ field, error: 'required' }));

const problems = {
  place: (data) => required(data, ['id', 'name']),
  cuisine: (data) => required(data, ['id', 'name', 'emoji']),
  dish: (data) => [
    ...required(data, ['id', 'name', 'placeId']),
    ...(isPrice(data.price) ? [] : [{ field: 'price', error: 'invalid' }]),
  ],
};

export const validRecord = (kind, data) => {
  if (!RECORD_KINDS.includes(kind)) return { ok: false, fields: [{ field: 'kind', error: 'invalid' }] };
  if (!isObject(data)) return { ok: false, fields: [{ field: 'data', error: 'invalid' }] };
  const fields = problems[kind](data);
  if (fields.length > 0) return { ok: false, fields };
  if (kind === 'cuisine') return validCuisine(data) ? { ok: true, data: cleanCuisine(data) } : { ok: false, fields: [{ field: 'data', error: 'invalid' }] };
  if (kind === 'place') {
    const place = { ...data, dishes: [] };
    return validPlace(place) ? { ok: true, data: placeData(cleanPlace(place)) } : { ok: false, fields: [{ field: 'data', error: 'invalid' }] };
  }
  return validDish(data) ? { ok: true, data: { ...cleanDish(data), placeId: data.placeId } } : { ok: false, fields: [{ field: 'data', error: 'invalid' }] };
};

// The places doc of the live records, in the order of their first record. A later record of a key wins.
export const fromRecords = (records) => {
  const places = new Map();
  const dishes = new Map();
  const cuisines = new Map();
  const targets = { place: places, dish: dishes, cuisine: cuisines };
  for (const { kind, key, data, deleted } of records) {
    const result = validRecord(kind, data);
    const target = targets[kind];
    if (!target) continue;
    if (deleted || !result.ok) target.delete(key);
    else target.set(key, result.data);
  }
  const byPlace = new Map([...places.keys()].map((key) => [key, []]));
  for (const { placeId, ...dish } of dishes.values()) byPlace.get(placeId)?.push(dish);
  return { version: 2, places: [...places].map(([key, place]) => ({ ...place, dishes: byPlace.get(key) })), cuisines: [...cuisines.values()] };
};
