// ==============================================================================
// GYM VIP — Contexto Global de Preferencias Visuales (Apariencia y Accesibilidad)
// Persistencia estricta por cuenta de correo, vista previa real y marca de guardado
// ==============================================================================

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from './AuthContext';

const ThemeContext = createContext(null);

export const DEFAULT_UI_PREFERENCES = {
  theme: 'dark', // 'dark' | 'light' | 'system'
  fontSize: 'system', // 'system' | 'normal' | 'large'
  contrast: 'normal', // 'normal' | 'high'
  reducedMotion: 'system', // 'system' | 'reduce' | 'normal'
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
    theme: ['dark', 'light', 'system'].includes(raw.theme) ? raw.theme : DEFAULT_UI_PREFERENCES.theme,
    fontSize: ['system', 'normal', 'large'].includes(raw.fontSize) ? raw.fontSize : DEFAULT_UI_PREFERENCES.fontSize,
    contrast: ['normal', 'high'].includes(raw.contrast) ? raw.contrast : DEFAULT_UI_PREFERENCES.contrast,
    reducedMotion: ['system', 'reduce', 'normal'].includes(raw.reducedMotion) ? raw.reducedMotion : DEFAULT_UI_PREFERENCES.reducedMotion,
    savedAt: typeof raw.savedAt === 'string' && raw.savedAt.trim() ? raw.savedAt : null,
  };
}

function loadPreferences(email) {
  try {
    const key = getUiPreferencesStorageKey(email);
    const saved = localStorage.getItem(key);
    if (saved) {
      return sanitizeUiPreferences(JSON.parse(saved));
    }
  } catch {
    // Fallback seguro si no hay almacenamiento accesible
  }
  return { ...DEFAULT_UI_PREFERENCES };
}

function resolveEffectiveTheme(themePreference) {
  if (themePreference === 'system' && typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return themePreference === 'light' ? 'light' : 'dark';
}

export function ThemeProvider({ children }) {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState(() => loadPreferences(user?.email));
  const [effectiveTheme, setEffectiveTheme] = useState(() => resolveEffectiveTheme(loadPreferences(user?.email).theme));

  useEffect(() => {
    const loaded = loadPreferences(user?.email);
    setPreferences(loaded);
    setEffectiveTheme(resolveEffectiveTheme(loaded.theme));
  }, [user?.email]);

  const persistPreferences = useCallback((nextPrefs) => {
    try {
      const key = getUiPreferencesStorageKey(user?.email);
      localStorage.setItem(key, JSON.stringify(nextPrefs));
    } catch {
      // Ignorar fallos de cuota de almacenamiento local
    }
  }, [user?.email]);

  const updatePreferences = useCallback((newPartial) => {
    setPreferences((prev) => {
      const updated = sanitizeUiPreferences({
        ...prev,
        ...newPartial,
        savedAt: new Date().toISOString(),
      });
      persistPreferences(updated);
      return updated;
    });
  }, [persistPreferences]);

  const resetPreferences = useCallback(() => {
    const resetState = {
      ...DEFAULT_UI_PREFERENCES,
      savedAt: new Date().toISOString(),
    };
    persistPreferences(resetState);
    setPreferences(resetState);
  }, [persistPreferences]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;

    const applyTheme = () => {
      const effective = resolveEffectiveTheme(preferences.theme);
      setEffectiveTheme(effective);
      root.setAttribute('data-theme', effective);
      root.setAttribute('data-color-mode', preferences.theme);
    };

    applyTheme();

    let mediaQuery = null;
    let listener = null;
    if (preferences.theme === 'system' && window.matchMedia) {
      mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      listener = () => applyTheme();
      if (mediaQuery.addEventListener) {
        mediaQuery.addEventListener('change', listener);
      } else if (mediaQuery.addListener) {
        mediaQuery.addListener(listener);
      }
    }

    root.setAttribute('data-font-size', preferences.fontSize);
    root.setAttribute('data-contrast', preferences.contrast);
    root.setAttribute('data-reduced-motion', preferences.reducedMotion);

    return () => {
      if (mediaQuery && listener) {
        if (mediaQuery.removeEventListener) {
          mediaQuery.removeEventListener('change', listener);
        } else if (mediaQuery.removeListener) {
          mediaQuery.removeListener(listener);
        }
      }
    };
  }, [preferences]);

  const value = useMemo(() => ({
    preferences,
    effectiveTheme,
    updatePreferences,
    resetPreferences,
  }), [preferences, effectiveTheme, updatePreferences, resetPreferences]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemePreferences() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemePreferences debe ser utilizado dentro de un ThemeProvider');
  }
  return context;
}

export default ThemeContext;
