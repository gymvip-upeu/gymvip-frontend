import { sanitizeHubPreferences } from '../../domain/policy/hubPreferences.js';

/** View preferences only. Credentials/session state use the separate session repository. */
export function createUiPreferencesRepository(local = () => globalThis.localStorage, tab = () => globalThis.sessionStorage) {
  return Object.freeze({
    readLocalSetting: key => local().getItem(key),
    writeLocalSetting: (key, value) => local().setItem(key, value),
    readTabSetting: key => tab().getItem(key),
    writeTabSetting: (key, value) => tab().setItem(key, value),
    removeTabSetting: key => tab().removeItem(key),
    readHubPreferences(userId, allowedIds) {
      if (!userId) return sanitizeHubPreferences({}, allowedIds);
      try { return sanitizeHubPreferences(JSON.parse(tab().getItem('gymvip_hub:' + userId) || '{}'), allowedIds); }
      catch { return sanitizeHubPreferences({}, allowedIds); }
    },
    saveHubPreferences(userId, value, allowedIds) {
      if (!userId) return;
      try { tab().setItem('gymvip_hub:' + userId, JSON.stringify(sanitizeHubPreferences(value, allowedIds))); }
      catch { /* Optional view preferences preserve the current in-memory value. */ }
    },
  });
}
