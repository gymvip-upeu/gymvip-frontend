// ==============================================================================
// GYM VIP — Pruebas Automatizadas de Preferencias Visuales y Temas (WCAG / Apariencia)
// Verifica persistencia en localStorage por cuenta, alto contraste, escala del sistema y timestamp
// ==============================================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import { getUiPreferencesStorageKey, sanitizeUiPreferences } from '../src/domain/model/uiPreferences.js';

class LocalStorageMock {
  constructor() {
    this.store = {};
  }
  getItem(key) {
    return this.store[key] || null;
  }
  setItem(key, value) {
    this.store[key] = String(value);
  }
  removeItem(key) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

globalThis.localStorage = new LocalStorageMock();

test('ThemePreferences: almacena y recupera preferencias aisladas por cuenta con contraste y savedAt', () => {
  localStorage.clear();
  const adminEmail = 'admin@vipcenterfit.pe';
  const recepcionEmail = 'recepcion@vipcenterfit.pe';

  const adminPrefs = { theme: 'light', fontSize: 'large', contrast: 'high', reducedMotion: 'normal', savedAt: '2026-11-28T15:00:00.000Z' };
  localStorage.setItem(getUiPreferencesStorageKey(adminEmail), JSON.stringify(adminPrefs));

  const recepcionPrefs = { theme: 'dark', fontSize: 'system', contrast: 'normal', reducedMotion: 'reduce', savedAt: '2026-11-28T15:05:00.000Z' };
  localStorage.setItem(getUiPreferencesStorageKey(recepcionEmail), JSON.stringify(recepcionPrefs));

  const loadedAdmin = sanitizeUiPreferences(JSON.parse(localStorage.getItem(getUiPreferencesStorageKey(adminEmail))));
  const loadedRecepcion = sanitizeUiPreferences(JSON.parse(localStorage.getItem(getUiPreferencesStorageKey(recepcionEmail))));

  assert.equal(loadedAdmin.theme, 'light');
  assert.equal(loadedAdmin.fontSize, 'large');
  assert.equal(loadedAdmin.contrast, 'high');
  assert.equal(loadedAdmin.savedAt, '2026-11-28T15:00:00.000Z');

  assert.equal(loadedRecepcion.theme, 'dark');
  assert.equal(loadedRecepcion.fontSize, 'system');
  assert.equal(loadedRecepcion.contrast, 'normal');
  assert.equal(loadedRecepcion.reducedMotion, 'reduce');
});

test('ThemePreferences: sanea valores desconocidos a defaults seguros incluyendo escala del sistema', () => {
  const invalid = { theme: 'neon-cyberpunk', fontSize: 'giant', contrast: 'ultra', reducedMotion: 'fast', savedAt: 123 };
  const sanitized = sanitizeUiPreferences(invalid);

  assert.equal(sanitized.theme, 'soft');
  assert.equal(sanitized.fontSize, 'system');
  assert.equal(sanitized.contrast, 'normal');
  assert.equal(sanitized.reducedMotion, 'system');
  assert.equal(sanitized.savedAt, null);
});

test('ThemePreferences: cuenta invitado o no autenticada usa clave default sin colisionar', () => {
  assert.equal(getUiPreferencesStorageKey(null), 'gymvip_ui_preferences_default');
  assert.equal(getUiPreferencesStorageKey(undefined), 'gymvip_ui_preferences_default');
  assert.equal(getUiPreferencesStorageKey('   '), 'gymvip_ui_preferences_default');
});

test('ThemePreferences: soft dark is distinct from OS theme and sound defaults to explicit opt-out', () => {
  assert.equal(sanitizeUiPreferences({ theme: 'soft' }).theme, 'soft');
  assert.equal(sanitizeUiPreferences({ theme: 'system' }).theme, 'system');
  assert.equal(sanitizeUiPreferences({ notificationSound: 'true' }).notificationSound, false);
  assert.equal(sanitizeUiPreferences({ notificationSound: true }).notificationSound, true);
});

test('ThemePreferences: el tema móvil conserva preferencias de accesibilidad y cuenta', () => {
  const raw = { theme: 'mobile', fontSize: 'large', contrast: 'high', reducedMotion: 'reduce', notificationSound: true };
  const next = sanitizeUiPreferences(raw);
  assert.equal(next.theme, 'mobile');
  assert.equal(next.fontSize, raw.fontSize);
  assert.equal(next.contrast, raw.contrast);
  assert.equal(next.reducedMotion, raw.reducedMotion);
  assert.equal(next.notificationSound, true);
  assert.notEqual(getUiPreferencesStorageKey('cuenta-a@example.test'), getUiPreferencesStorageKey('cuenta-b@example.test'));
});
