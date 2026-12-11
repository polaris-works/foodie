// The photos of places and dishes (PLC-37, PLC-41): named by the lowercase hex SHA-256 of their bytes, stored on the device
// and in the foodie API. The limits are the ones of the API.
export const PHOTO_LIMIT = 307200;
export const PHOTO_SIDE = 1280;

const PHOTO_ID = /^[0-9a-f]{64}$/;

export const isPhotoId = (value) => typeof value === 'string' && PHOTO_ID.test(value);

// The path of a photo in the foodie API, after API_BASE.
export const photoKey = (id) => `/photos/${id}`;

// The photos that a doc names, of its places and of their dishes, each one time.
export const photoIds = (doc) =>
  [...new Set(doc.places.flatMap((place) => [place.photo, ...place.dishes.map((dish) => dish.photo)]).filter(isPhotoId))];
