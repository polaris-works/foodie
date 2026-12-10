// Sign-in to foodie with the identity of bodega (ACC-3, ACC-4, ACC-6, ACC-11). Google sign-in is a
// redirect with PKCE S256: the app builds the URL from `googleClientId` of `GET /v1/meta` and sends the
// `code` to bodega on return. `fetch` and the storage are parameters, so a test runs with no network.
import { API_BASE } from '#config';
import { savePending, takePending } from '#session';

export const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
// The audience of the tokens of foodie at bodega (AUTH-10).
export const APP = 'foodie';

export class AuthError extends Error {
  constructor(type, status = 0) {
    super(`Auth ${type} (${status})`);
    this.type = type;
    this.status = status;
  }
}

const typeOf = (status) => {
  if (status === 401 || status === 403) return 'auth';
  if (status === 400 || status === 404) return 'invalid';
  // The server limits the rate of requests: the request is fine, and it is worth a retry soon.
  if (status === 429) return 'rate';
  return 'server';
};

const call = async (fetch, method, path, body) => {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      cache: 'no-store',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AuthError('network');
  }
  if (!response.ok) throw new AuthError(typeOf(response.status), response.status);
  if (response.status === 204) return null;
  try {
    return await response.json();
  } catch {
    throw new AuthError('server', response.status);
  }
};

const base64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const random = (length) => base64url(crypto.getRandomValues(new Uint8Array(length)));
const sha256 = (text) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));

const sessionOf = ({ accessToken, refreshToken, user }) => ({
  accessToken,
  refreshToken,
  user: { id: user.id, email: user.email, access: user.access },
});

// Sends the browser to Google. The state, the verifier and the return address wait in `storage`
// (sessionStorage) for the time of the redirect.
export const startSignIn = async ({ fetch, storage, location }) => {
  const { googleClientId } = await call(fetch, 'GET', '/meta');
  if (!googleClientId) throw new AuthError('invalid');
  const pending = { state: random(16), verifier: random(32), redirectUri: `${location.origin}${location.pathname}` };
  if (!savePending(storage, pending)) throw new AuthError('storage');
  const query = new URLSearchParams({
    client_id: googleClientId,
    redirect_uri: pending.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    code_challenge: base64url(await sha256(pending.verifier)),
    code_challenge_method: 'S256',
    state: pending.state,
  });
  location.assign(`${AUTHORIZE_URL}?${query}`);
};

// The return from Google. A return with no `code` (a cancel), with no pending sign-in or with another
// `state` is a `state` error and sends nothing.
export const finishSignIn = async ({ fetch, storage, url }) => {
  const pending = takePending(storage);
  const code = url.searchParams.get('code');
  if (!pending || !code || url.searchParams.get('state') !== pending.state) throw new AuthError('state');
  return sessionOf(
    await call(fetch, 'POST', '/auth/google/code', { code, codeVerifier: pending.verifier, redirectUri: pending.redirectUri, app: APP }),
  );
};

// Bodega rotates the refresh token and reads the access row again (AUTH-12).
export const refresh = async ({ fetch, session }) => sessionOf(await call(fetch, 'POST', '/auth/refresh', { refreshToken: session.refreshToken }));

export const logout = async ({ fetch, session }) => {
  await call(fetch, 'POST', '/auth/logout', { refreshToken: session.refreshToken });
};
