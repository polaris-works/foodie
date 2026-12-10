// The name of this app in storage keys, cache names and file names. `npm run init` rewrites it.
export const APP_SLUG = 'pwa-foodie';

// The hosts that serve the foodie API under the same origin (ACC-3). Elsewhere the app works offline only.
export const SYNC_HOSTS = ['spinach.polarisworks.duckdns.org', 'localhost', '127.0.0.1'];

export const canSignIn = (hostname) => SYNC_HOSTS.includes(hostname);

// The API is on the origin of the app: `/v1/auth/*` goes to bodega, the rest to the foodie API.
export const API_BASE = '/v1';
