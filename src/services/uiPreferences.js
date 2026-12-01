// Shared pure preference policy, used by the provider and its tests.
export const DEFAULT_UI_PREFERENCES = {
  theme: 'soft', // 'soft' | 'light' | 'mobile' | 'system'; legacy explicit 'dark' remains supported
  fontSize: 'system', // 'system' | 'normal' | 'large'
  contrast: 'normal', // 'normal' | 'high'
  reducedMotion: 'system', // 'system' | 'reduce' | 'normal'
  notificationSound: false,
  savedAt: null,
};

export function getUiPreferencesStorageKey(email) {
  if (email && typeof email === 'string' && email.trim()) {
    return `gymvip_ui_preferences_${email.trim().toLowerCase()}`;
  }
  return 'gymvip_ui_preferences_default';
}

export function sanitizeUiPreferences(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_UI_PREFERENCES };
  return {
    theme: ['dark', 'soft', 'light', 'mobile', 'system'].includes(raw.theme) ? raw.theme : DEFAULT_UI_PREFERENCES.theme,
    fontSize: ['system', 'normal', 'large'].includes(raw.fontSize) ? raw.fontSize : DEFAULT_UI_PREFERENCES.fontSize,
    contrast: ['normal', 'high'].includes(raw.contrast) ? raw.contrast : DEFAULT_UI_PREFERENCES.contrast,
    reducedMotion: ['system', 'reduce', 'normal'].includes(raw.reducedMotion) ? raw.reducedMotion : DEFAULT_UI_PREFERENCES.reducedMotion,
    notificationSound: raw.notificationSound === true,
    savedAt: typeof raw.savedAt === 'string' && raw.savedAt.trim() ? raw.savedAt : null,
  };
}

