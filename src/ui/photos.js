// The photos on the device (PLC-37, SYN-12): the shrink of a picked picture, the IndexedDB store
// `<slug>-photos` (store `photos`: id → Blob; store `uploads`: the ids that wait for their upload),
// the upload and the download through the foodie API, and the blob URLs that the views show.
import { APP_SLUG, API_BASE } from '#config';
import { PHOTO_LIMIT, PHOTO_SIDE, photoKey } from '#photos';
import { el, render } from '#ui/context';

const QUALITIES = [0.8, 0.7, 0.6, 0.5, 0.4];
const TYPES = ['image/webp', 'image/jpeg'];

let opening = null;
const open = () =>
  (opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(`${APP_SLUG}-photos`, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('photos');
      request.result.createObjectStore('uploads');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));

// One transaction; resolves to the result of the request that `work` returns, when the transaction ends.
const run = async (stores, mode, work) => {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const request = work(tx);
    tx.oncomplete = () => resolve(request?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
};

const getPhoto = (id) => run('photos', 'readonly', (tx) => tx.objectStore('photos').get(id));
const pendingIds = () => run('uploads', 'readonly', (tx) => tx.objectStore('uploads').getAllKeys());
const doneUpload = (id) => run('uploads', 'readwrite', (tx) => tx.objectStore('uploads').delete(id));

const canvasBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

// The longest side to 1280 px, then WebP from quality 0.8 down to 0.4, then JPEG, until it fits in
// 300 KB. Rejects with an error value.
export const shrinkPhoto = async (file) => {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw { key: 'error.photoUnreadable' };
  }
  const scale = Math.min(1, PHOTO_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = el('canvas', { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const type of TYPES) {
    for (const quality of QUALITIES) {
      const blob = await canvasBlob(canvas, type, quality);
      // A browser with no WebP encoder answers PNG: the next type is tried.
      if (blob?.type === type && blob.size <= PHOTO_LIMIT) return { blob, type };
    }
  }
  throw { key: 'error.photoTooLarge' };
};

// The blob URLs of the photos read in this start; null for a photo that is not on the device.
// shortcut: the URLs live until the app closes; revoke them if a user keeps hundreds of photos.
const urls = new Map();

// Keeps the photo and marks it for upload. Resolves to its id.
export const storePhoto = async (blob) => {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  const id = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  await run(['photos', 'uploads'], 'readwrite', (tx) => {
    tx.objectStore('photos').put(blob, id);
    return tx.objectStore('uploads').put(true, id);
  });
  urls.set(id, URL.createObjectURL(blob));
  return id;
};

export const photoUrl = async (id) => {
  const blob = await getPhoto(id);
  return blob ? URL.createObjectURL(blob) : null;
};

// The URL of a photo for a render, or null while it loads or when it is missing; a load renders again.
export const photoSrc = (id) => {
  if (!id) return null;
  if (!urls.has(id)) {
    urls.set(id, null);
    photoUrl(id)
      .then((url) => {
        if (!url) return;
        urls.set(id, url);
        render();
      })
      .catch(() => {});
  }
  return urls.get(id);
};

const request = (fetch, session, method, id, blob) =>
  fetch(`${API_BASE}${photoKey(id)}`, {
    method,
    headers: { Authorization: `Bearer ${session.accessToken}`, ...(blob ? { 'Content-Type': blob.type } : {}) },
    body: blob,
  });

// Sends each photo that waits for its upload. A refused photo (413, 415, 422) is not sent again; a 401,
// a server or a network error stops, and the next sync tries again. Resolves to the ids still waiting.
export const uploadPending = async ({ fetch, session }) => {
  try {
    for (const id of await pendingIds()) {
      const blob = await getPhoto(id);
      const response = blob ? await request(fetch, session, 'PUT', id, blob) : null;
      if (response && (response.status === 401 || response.status >= 500)) break;
      await doneUpload(id);
    }
  } catch {
    // A network error: the ids stay.
  }
  return pendingIds().catch(() => []);
};

// Fetches each photo of `ids` that is not on the device. Resolves to the count stored.
export const downloadMissing = async ({ fetch, session, ids }) => {
  let stored = 0;
  try {
    for (const id of ids) {
      if (await getPhoto(id)) continue;
      const response = await request(fetch, session, 'GET', id);
      if (response.status === 401) break;
      if (!response.ok) continue;
      const blob = await response.blob();
      await run('photos', 'readwrite', (tx) => tx.objectStore('photos').put(blob, id));
      urls.delete(id);
      stored += 1;
    }
  } catch {
    // A network error: the next sync tries again.
  }
  return stored;
};

// SET-2: Delete all data deletes the photos too. Resolves when the store is gone, or failed to go.
export const dropPhotos = () =>
  new Promise((resolve) => {
    try {
      const request = indexedDB.deleteDatabase(`${APP_SLUG}-photos`);
      request.onsuccess = request.onerror = request.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
