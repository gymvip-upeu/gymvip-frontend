// ==============================================================================
// GYM VIP — Pruebas Automatizadas de Preferencias Visuales y Temas (WCAG / Apariencia)
// Verifica persistencia en localStorage por cuenta, alto contraste, escala del sistema y timestamp
// ==============================================================================

import test from 'node:test';
import assert from 'node:assert/strict';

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

const DEFAULT_UI_PREFERENCES = {
  theme: 'dark',
  fontSize: 'system',
  contrast: 'normal',
  reducedMotion: 'system',
  savedAt: null,
};

function getUiPreferencesStorageKey(email) {
  if (email && typeof email === 'string' && email.trim()) {
    return `gymvip_ui_preferences_${email.trim().toLowerCase()}`;
  }
  return 'gymvip_ui_preferences_default';
}

function sanitizeUiPreferences(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_UI_PREFERENCES };
  return {
    theme: ['dark', 'light', 'system'].includes(raw.theme) ? raw.theme : DEFAULT_UI_PREFERENCES.theme,
    fontSize: ['system', 'normal', 'large'].includes(raw.fontSize) ? raw.fontSize : DEFAULT_UI_PREFERENCES.fontSize,
    contrast: ['normal', 'high'].includes(raw.contrast) ? raw.contrast : DEFAULT_UI_PREFERENCES.contrast,
    reducedMotion: ['system', 'reduce', 'normal'].includes(raw.reducedMotion) ? raw.reducedMotion : DEFAULT_UI_PREFERENCES.reducedMotion,
    savedAt: typeof raw.savedAt === 'string' && raw.savedAt.trim() ? raw.savedAt : null,
  };
}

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

  assert.equal(sanitized.theme, 'dark');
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
