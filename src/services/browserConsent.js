export const CONSENT_VERSION = '2026-11-29';
export const CONSENT_KEY = 'gymvip_browser_consent';
export const CONSENT_EVENT = 'gymvip-browser-consent';

export function readBrowserConsent(storage) {
  try {
    const value = JSON.parse((storage ?? globalThis.localStorage)?.getItem(CONSENT_KEY) || 'null');
    if (value?.version !== CONSENT_VERSION || typeof value.telemetry !== 'boolean') return null;
    return value;
  } catch { return null; }
}

export function hasTelemetryConsent() {
  return readBrowserConsent()?.telemetry === true;
}

export function saveBrowserConsent(telemetry, storage) {
  const value = { version: CONSENT_VERSION, necessary: true, telemetry: Boolean(telemetry), savedAt: new Date().toISOString() };
  try { (storage ?? globalThis.localStorage)?.setItem(CONSENT_KEY, JSON.stringify(value)); } catch { /* Current tab still receives the choice. */ }
  globalThis.dispatchEvent?.(new Event(CONSENT_EVENT));
  return value;
}

export async function requestBrowserNotifications() {
  if (!globalThis.isSecureContext || !globalThis.Notification) return 'unsupported';
  if (globalThis.Notification.permission !== 'default') return globalThis.Notification.permission;
  try { return await globalThis.Notification.requestPermission(); } catch { return 'unsupported'; }
}
