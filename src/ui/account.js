// The account screens (ACC-2): Sign in, with Google or offline, and Waiting for approval, over the
// whole app; and the group Account of Settings (ACC-8). The places stay on the device: nothing
// syncs yet.
import { startSignIn, finishSignIn, refresh as refreshSession, logout as logoutSession, AuthError } from '#auth';
import { loadSession, saveSession, dropSession, routeAtStart, loadOffline, saveOffline, dropOffline } from '#session';
import { canSignIn } from '#config';
import { $, storage, t, showToast } from '#ui/context';

const SCREENS = ['login', 'waiting'];

// The Google redirect keeps its state and verifier for one tab only (ACC-4).
const pendingStorage = (() => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
})();

const fetch = window.fetch.bind(window);

// ACC-9 and ACC-11: with no storage, or on a host with no foodie API, the app keeps no session, shows
// no account screen and works as before.
const client = Boolean(storage) && canSignIn(location.hostname);

// The screen in view, or null.
let screen = null;
// Use offline for this start, when the storage refused the flag (ACC-10).
let offlineNow = false;
// A refresh in progress, so that the start and an `online` event send one request.
let refreshing = null;

const sessionNow = () => (client ? loadSession(storage) : null);

// True while a session is saved: Delete all data then also logs out (SET-2).
export const signedIn = () => sessionNow() !== null;

const isOffline = () => offlineNow || loadOffline(storage);

export const renderAccount = () => {
  $('account-group').hidden = !client;
  const session = sessionNow();
  $('account-row').hidden = !session;
  $('logout').hidden = !session;
  $('account-login').hidden = session !== null;
  $('account-email').textContent = session ? session.user.email : '';
};

const show = (name) => {
  screen = name;
  $('auth').hidden = name === null;
  for (const id of SCREENS) $(id).hidden = id !== name;
  if (name) {
    $('auth').setAttribute('aria-labelledby', `${name}-title`);
    $(`${name}-title`).focus();
  }
  renderAccount();
};

const showRoute = (session) => {
  const route = routeAtStart(session, isOffline());
  // ACC-10: an approved session that opens the app removes the flag.
  if (route === 'app' && session) {
    dropOffline(storage);
    offlineNow = false;
  }
  show(route === 'app' ? null : route);
};

const showError = (key) => {
  $('login-error').textContent = key ? t(key) : '';
  $('login-error').hidden = !key;
};

const errorKey = (error) => {
  if (error?.type === 'rate') return 'account.error.tooMany';
  if (!(error instanceof AuthError) || error.type === 'network' || error.type === 'server') return 'account.error.network';
  return 'account.error.google';
};

// The buttons of a screen wait for its request, so that a second tap sends nothing (rate limit).
const busy = async (name, task) => {
  const buttons = [...$(name).querySelectorAll('button')];
  buttons.forEach((button) => {
    button.disabled = true;
  });
  try {
    await task();
  } finally {
    buttons.forEach((button) => {
      button.disabled = false;
    });
  }
};

const enter = (session) => {
  saveSession(storage, session);
  showRoute(session);
};

// A device with the offline flag goes back to the app (the Log out of Waiting for approval). Bodega
// revokes the refresh family when it can; the local session goes at once (ACC-8).
const logout = () => {
  const session = sessionNow();
  if (session) logoutSession({ fetch, session }).catch(() => {});
  dropSession(storage);
  showError(null);
  showRoute(null);
};

// ACC-10: Use offline opens the app, for this start too when the storage refuses the flag.
const useOffline = () => {
  offlineNow = !saveOffline(storage);
  showError(null);
  show(null);
};

// ACC-8: Sign in with Google of Settings, on a device that works offline.
const openLogin = () => {
  showError(null);
  show('login');
};

// ACC-4: the state and the verifier wait in sessionStorage; the browser leaves for Google.
const google = () =>
  busy('login', async () => {
    showError(null);
    try {
      await startSignIn({ fetch, storage: pendingStorage, location });
    } catch (error) {
      showError(errorKey(error));
    }
  });

// ACC-4: the return from Google. app.js has removed `code`, `state` and `error` from the address bar
// already; `url` is the address of the return.
const finishOAuth = async (url) => {
  show('login');
  await busy('login', async () => {
    try {
      enter(await finishSignIn({ fetch, storage: pendingStorage, url }));
    } catch (error) {
      showError(errorKey(error));
    }
  });
};

// ACC-6: a fresh session carries `access`. An auth error ends the session; any other error keeps
// it, and the next start or `online` event tries again. Resolves to the fresh session, or null.
const refresh = () => {
  const session = sessionNow();
  if (!session) return Promise.resolve(null);
  refreshing ??= refreshSession({ fetch, session })
    .then((fresh) => {
      // A logout during the request: the answer saves nothing.
      if (sessionNow()?.refreshToken !== session.refreshToken) return null;
      enter(fresh);
      return fresh;
    })
    .catch((error) => {
      if (error?.type === 'auth') logout();
      else if (screen === 'waiting') showToast(t(errorKey(error)));
      return null;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

// ACC-7: Check again.
const checkAgain = () =>
  busy('waiting', async () => {
    const fresh = await refresh();
    if (fresh && fresh.user.access !== 'approved') showToast(t('account.waiting.still'));
  });

// ACC-1 and ACC-6: a saved session opens at once, offline too; online, it is refreshed after.
export const startAccount = (returnUrl) => {
  if (!client) return;
  if (returnUrl) {
    finishOAuth(returnUrl);
    return;
  }
  const session = sessionNow();
  showRoute(session);
  if (session && navigator.onLine) refresh();
};

export const goOnline = () => {
  if (client && screen !== 'login') refresh();
};

export const isAccountOpen = () => screen !== null;

// ACC-2: Sign in over an open app (the offline flag is set) closes with Escape, as Use offline.
export const closeAccount = () => {
  if (screen === 'login' && isOffline()) show(null);
};

export const bind = () => {
  if (!client) return;
  $('login-google').addEventListener('click', google);
  $('waiting-check').addEventListener('click', checkAgain);
  $('waiting-logout').addEventListener('click', logout);
  $('logout').addEventListener('click', logout);
  $('login-offline').addEventListener('click', useOffline);
  $('account-login').addEventListener('click', openLogin);
};
