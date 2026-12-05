import { readSession, SESSION_KEY } from './browserSession.js';

/** Lazy browser drivers keep construction/test composition independent of DOM/storage availability. */
export function createSessionPersistence(local = () => globalThis.localStorage, tab = () => globalThis.sessionStorage) {
  const readCurrentSession = () => readSession(local());
  const saveCurrentSession = session => local().setItem(SESSION_KEY, JSON.stringify(session));
  return Object.freeze({
    readCurrentSession,
    saveCurrentSession,
    clearCurrentSession: () => local().removeItem(SESSION_KEY),
    takeLegacySessionToken() {
      const token = local().getItem('gymvip_token');
      for (const key of ['gymvip_token', 'gymvip_user', 'gymvip_locked_account']) local().removeItem(key);
      tab().removeItem('gymvip_locked');
      return token;
    },
    recordSessionActivity(token, now, minimumInterval) {
      const saved = readCurrentSession();
      if (saved?.token === token && now - saved.lastActivity >= minimumInterval) saveCurrentSession({ ...saved, lastActivity: now });
    },
  });
}
