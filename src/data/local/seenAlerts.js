import { getSeenAlertsStorageKey } from '../../domain/usecase/bellNotifications.js';
export function readSeenAlertIds(email) {
  try {
    const raw = localStorage.getItem(getSeenAlertsStorageKey(email));
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}
export function writeSeenAlertIds(email, seenSet) {
  try {
    localStorage.setItem(getSeenAlertsStorageKey(email), JSON.stringify(Array.from(seenSet)));
  } catch {
    // Sin persistencia disponible en modo restringido
  }
}