// The triggers of the sync (SYN-9): at the start, at `online`, when the app comes back in view and
// 2 s after the last local change; only with an approved session on a device bound to its user.
import { bindUser, syncOnce } from '#sync';
import { loadSession } from '#session';
import { canSignIn } from '#config';
import { AuthError } from '#auth';
import { storage, state, commit, onChange } from '#ui/context';
import { refresh as refreshAccount } from '#ui/account';

export const SYNC_DELAY_MS = 2000;

const fetch = window.fetch.bind(window);
const client = Boolean(storage) && canSignIn(location.hostname);

let running = null;
let again = false;
let timer = null;

// One refresh for the whole app: ui/account.js shares it, saves the fresh session and ends a refused one.
const refresh = async () => {
  const fresh = await refreshAccount();
  if (!fresh) throw new AuthError('auth');
  return fresh;
};

const approved = () => {
  const session = client ? loadSession(storage) : null;
  return session?.user.access === 'approved' ? session : null;
};

// A trigger during a sync runs one more sync after it.
export const syncNow = () => {
  if (running) {
    again = true;
    return running;
  }
  const session = approved();
  // SYN-4: a different user waits for the choice of the user; nothing uploads.
  if (!session || !navigator.onLine || bindUser(storage, session.user.id) === 'different') return Promise.resolve();
  running = syncOnce({ fetch, storage, session, doc: state, refresh })
    .then((result) => {
      if (result.pulled > 0) commit(result.doc, { queue: false });
    })
    // A network or server error: the next trigger tries again.
    .catch(() => {})
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        syncNow();
      }
    });
  return running;
};

export const bind = () => {
  if (!client) return;
  window.addEventListener('online', syncNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncNow();
  });
  onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(syncNow, SYNC_DELAY_MS);
  });
};
