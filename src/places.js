import { APP_SLUG } from '#config';
import { CUISINES, isCustomId } from '#cuisines';
import { isLocation } from '#geo';
import { isPhotoId } from '#photos';

// The places doc: restaurants and their dishes, newest place first.
export const PLACES_KEY = `${APP_SLUG}.places`;
export const LIMITS = { name: 80, area: 60, note: 280 };
export const DEFAULT_TIER = 2;

export const emptyPlaces = () => ({ version: 2, places: [], cuisines: [] });

const missing = (state) => ({ state, error: { key: 'error.placeMissing' } });
const styleMissing = (state) => ({ state, error: { key: 'error.cuisineMissing' } });
const EMOJI_MAX = 16;

const isObject = (value) => typeof value === 'object' && value !== null;
const isText = (value) => typeof value === 'string' && value.trim() !== '';
const inRange = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

const cleanLocation = (value) => (isLocation(value) ? { lat: value.lat, lng: value.lng } : null);
const cleanTier = (value) => (inRange(value, 1, 4) ? value : DEFAULT_TIER);
const cleanRating = (value) => (inRange(value, 1, 5) ? value : null);
const text = (value) => String(value ?? '').trim();

// PLC-5: a built-in id or a well-formed custom id is kept, even with no style in the doc.
const cleanCuisineId = (id) => (CUISINES.some((cuisine) => cuisine.id === id) || isCustomId(id) ? id : 'other');

const checkLength = (value, field, key) =>
  value.length > LIMITS[field] ? { key, params: { max: LIMITS[field] } } : null;

// The clean editable fields, or an error. `fields` is complete.
const checkFields = (fields) => {
  const name = text(fields.name);
  const area = text(fields.area);
  const note = text(fields.note);
  const error = !name
    ? { key: 'error.nameRequired' }
    : checkLength(name, 'name', 'error.nameTooLong') ??
      checkLength(area, 'area', 'error.areaTooLong') ??
      checkLength(note, 'note', 'error.noteTooLong');
  if (error) return { error };
  return {
    clean: {
      name,
      cuisine: cleanCuisineId(fields.cuisine),
      area,
      tier: cleanTier(fields.tier),
      location: cleanLocation(fields.location),
      rating: cleanRating(fields.rating),
      note,
      photo: isPhotoId(fields.photo) ? fields.photo : null,
    },
  };
};

export const findPlace = (state, id) => state.places.find((place) => place.id === id) ?? null;

export const addPlace = (state, fields, id = crypto.randomUUID(), now = new Date()) => {
  const { clean, error } = checkFields(fields ?? {});
  if (error) return { state, error };
  const place = { id, ...clean, favorite: false, dishes: [], created: now.toISOString() };
  return { state: { ...state, places: [place, ...state.places] } };
};

// `fields` may hold only some of name, cuisine, area, tier, location, rating, note, photo; the rest is kept.
export const editPlace = (state, id, fields) => {
  const place = findPlace(state, id);
  if (!place) return missing(state);
  const merged = { ...place };
  for (const key of ['name', 'cuisine', 'area', 'tier', 'location', 'rating', 'note', 'photo']) {
    if (fields?.[key] !== undefined) merged[key] = fields[key];
  }
  const { clean, error } = checkFields(merged);
  if (error) return { state, error };
  return { state: { ...state, places: state.places.map((other) => (other.id === id ? { ...place, ...clean } : other)) } };
};

export const deletePlace = (state, id) => {
  if (!findPlace(state, id)) return missing(state);
  return { state: { ...state, places: state.places.filter((place) => place.id !== id) } };
};

// PLC-27: an import while signed in adds the places of the backup and updates the ones it has. A
// place of both keeps its local dishes that the backup lacks; nothing is deleted. New places go first.
export const mergePlaces = (state, backup) => {
  const incoming = new Map(backup.places.map((place) => [place.id, place]));
  const merged = state.places.map((place) => {
    const other = incoming.get(place.id);
    if (!other) return place;
    const dishes = new Map(other.dishes.map((dish) => [dish.id, dish]));
    const own = new Set(place.dishes.map((dish) => dish.id));
    return { ...other, dishes: [...place.dishes.map((dish) => dishes.get(dish.id) ?? dish), ...other.dishes.filter((dish) => !own.has(dish.id))] };
  });
  const added = backup.places.filter((place) => !findPlace(state, place.id));
  const styles = new Map(backup.cuisines.map((style) => [style.id, style]));
  const cuisines = [
    ...state.cuisines.map((style) => styles.get(style.id) ?? style),
    ...[...styles.values()].filter((style) => !state.cuisines.some((own) => own.id === style.id)),
  ];
  return { state: { ...state, places: [...added, ...merged], cuisines } };
};

export const toggleFavorite = (state, id) => {
  const place = findPlace(state, id);
  if (!place) return missing(state);
  return { state: { ...state, places: state.places.map((other) => (other.id === id ? { ...place, favorite: !place.favorite } : other)) } };
};

export const validDish = (dish) =>
  isObject(dish) &&
  isText(dish.id) &&
  isText(dish.name) &&
  (dish.price === null || (Number.isInteger(dish.price) && dish.price >= 0));

export const cleanDish = (dish) => ({
  id: dish.id,
  name: dish.name.trim(),
  price: dish.price,
  star: dish.star === true,
  rating: cleanRating(dish.rating),
  note: text(dish.note),
  photo: isPhotoId(dish.photo) ? dish.photo : null,
});

export const validPlace = (place) =>
  isObject(place) &&
  isText(place.id) &&
  isText(place.name) &&
  Array.isArray(place.dishes) &&
  place.dishes.every(validDish) &&
  new Set(place.dishes.map((dish) => dish.id)).size === place.dishes.length;

export const cleanPlace = (place) => ({
  id: place.id,
  name: place.name.trim(),
  cuisine: cleanCuisineId(place.cuisine),
  area: text(place.area),
  tier: cleanTier(place.tier),
  location: cleanLocation(place.location),
  favorite: place.favorite === true,
  rating: cleanRating(place.rating),
  note: text(place.note),
  photo: isPhotoId(place.photo) ? place.photo : null,
  dishes: place.dishes.map(cleanDish),
  created: typeof place.created === 'string' ? place.created : new Date(0).toISOString(),
});

// PLC-38: the user's cooking styles `{ id, name, emoji }`, oldest first.
const findCuisine = (state, id) => state.cuisines.find((style) => style.id === id) ?? null;

export const validCuisine = (style) =>
  isObject(style) &&
  isCustomId(style.id) &&
  isText(style.name) &&
  style.name.trim().length <= LIMITS.name &&
  isText(style.emoji) &&
  style.emoji.trim().length <= EMOJI_MAX;

export const cleanCuisine = (style) => ({ id: style.id, name: style.name.trim(), emoji: style.emoji.trim() });

// The clean style, or an error. `names` are the built-in names in the current language.
const checkCuisine = (state, { id, name: rawName, emoji: rawEmoji }, names) => {
  const name = text(rawName);
  const emoji = text(rawEmoji);
  const same = (other) => other.toLocaleLowerCase() === name.toLocaleLowerCase();
  const error = !name
    ? { key: 'error.cuisineNameRequired' }
    : checkLength(name, 'name', 'error.cuisineNameTooLong') ??
      (!emoji || emoji.length > EMOJI_MAX ? { key: 'error.cuisineEmojiRequired' } : null) ??
      (names.some(same) || state.cuisines.some((style) => style.id !== id && same(style.name)) ? { key: 'error.cuisineExists' } : null);
  return error ? { error } : { clean: { id, name, emoji } };
};

export const addCuisine = (state, fields, names, id = `c-${crypto.randomUUID()}`) => {
  const { clean, error } = checkCuisine(state, { ...fields, id }, names);
  if (error) return { state, error };
  return { state: { ...state, cuisines: [...state.cuisines, clean] } };
};

export const editCuisine = (state, id, fields, names) => {
  const style = findCuisine(state, id);
  if (!style) return styleMissing(state);
  const { clean, error } = checkCuisine(state, { id, name: fields?.name ?? style.name, emoji: fields?.emoji ?? style.emoji }, names);
  if (error) return { state, error };
  return { state: { ...state, cuisines: state.cuisines.map((other) => (other.id === id ? clean : other)) } };
};

// The places keep the id; they show `other` until a style with that id exists again.
export const deleteCuisine = (state, id) => {
  if (!findCuisine(state, id)) return styleMissing(state);
  return { state: { ...state, cuisines: state.cuisines.filter((style) => style.id !== id) } };
};

// A clean version 2 doc, or null. Version 1 has no styles and migrates to version 2.
export const normalizePlaces = (data) => {
  if (!isObject(data) || ![1, 2].includes(data.version) || !Array.isArray(data.places)) return null;
  const rawStyles = data.version === 1 ? [] : data.cuisines;
  if (!Array.isArray(rawStyles) || !data.places.every(validPlace)) return null;
  const places = data.places.map(cleanPlace);
  if (new Set(places.map((place) => place.id)).size !== places.length) return null;
  const cuisines = [];
  for (const style of rawStyles.filter(validCuisine)) {
    if (!cuisines.some((own) => own.id === style.id)) cuisines.push(cleanCuisine(style));
  }
  return { version: 2, places, cuisines };
};
