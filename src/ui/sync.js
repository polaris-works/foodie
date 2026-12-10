// The triggers of the sync (SYN-9): at the start, at `online`, when the app comes back in view and
// 2 s after the last local change; only with an approved session on a device bound to its user. The
// photos go up before the push and come down after the pull (SYN-12).
import { bindUser, syncOnce } from '#sync';
import { photoIds } from '#photos';
import { loadSession } from '#session';
import { canSignIn } from '#config';
import { AuthError } from '#auth';
import { $, storage, state, commit, render, onChange } from '#ui/context';
import { refresh as refreshAccount, renderAccount } from '#ui/account';
import { uploadPending, downloadMissing } from '#ui/photos';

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
  running = (async () => {
    const waiting = await uploadPending({ fetch, session });
    const result = await syncOnce({ fetch, storage, session, doc: state, refresh, waiting });
    if (result.pulled > 0) commit(result.doc, { queue: false });
    const stored = result.session
      ? await downloadMissing({ fetch, session: result.session, ids: photoIds(state) })
      : 0;
    // A refresh during the sync: the photos that waited go up now, and their places at the next sync.
    if (result.session && waiting.length > 0 && (await uploadPending({ fetch, session: result.session })).length < waiting.length) again = true;
    // The photos that came down, or only the sync state of Settings › Account.
    if (stored > 0) render();
    else renderAccount();
  })()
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
  // SYN-10: after ui/account.js has bound the new user, the sync pulls the places of the account.
  $('switch-replace').addEventListener('click', syncNow);
  onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(syncNow, SYNC_DELAY_MS);
  });
};
