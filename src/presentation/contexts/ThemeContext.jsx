import { useApplicationServices } from './ApplicationContext.jsx';
// ==============================================================================
// GYM VIP — Contexto Global de Preferencias Visuales (Apariencia y Accesibilidad)
// Persistencia estricta por cuenta de correo, vista previa real y marca de guardado
// ==============================================================================

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from './AuthContext.jsx';
import { DEFAULT_UI_PREFERENCES, getUiPreferencesStorageKey, sanitizeUiPreferences } from '../../domain/model/uiPreferences.js';
export { DEFAULT_UI_PREFERENCES, getUiPreferencesStorageKey, sanitizeUiPreferences } from '../../domain/model/uiPreferences.js';

import { mobileCssVariables, mobilePreferenceVariables } from '../theme/mobileTokens.js';

const ThemeContext = createContext(null);

function loadPreferences(email, readLocalSetting) {
  try {
    const key = getUiPreferencesStorageKey(email);
    const saved = readLocalSetting(key);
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
  return ['light', 'soft', 'mobile'].includes(themePreference) ? themePreference : 'dark';
}

export function ThemeProvider({ children }) {
  const { readLocalSetting, writeLocalSetting } = useApplicationServices().uiPreferences;

  const { user } = useAuth();
  const account = user?.email || '';
  const [stored, setStored] = useState(() => ({ account, preferences: loadPreferences(account, readLocalSetting) }));
  const preferences = stored.account === account ? stored.preferences : loadPreferences(account, readLocalSetting);
  const setPreferences = useCallback(value => setStored(prev => ({ account, preferences: typeof value === 'function' ? value(prev.account === account ? prev.preferences : loadPreferences(account, readLocalSetting)) : value })), [account]);
  const [effectiveTheme, setEffectiveTheme] = useState(() => resolveEffectiveTheme(loadPreferences(user?.email, readLocalSetting).theme));

  useEffect(() => {
    const loaded = loadPreferences(user?.email, readLocalSetting);
    setPreferences(loaded);
    setEffectiveTheme(resolveEffectiveTheme(loaded.theme));
  }, [user?.email, setPreferences]);

  const persistPreferences = useCallback((nextPrefs) => {
    try {
      const key = getUiPreferencesStorageKey(user?.email);
      writeLocalSetting(key, JSON.stringify(nextPrefs));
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
  }, [persistPreferences, setPreferences]);

  const resetPreferences = useCallback(() => {
    const resetState = {
      ...DEFAULT_UI_PREFERENCES,
      savedAt: new Date().toISOString(),
    };
    persistPreferences(resetState);
    setPreferences(resetState);
  }, [persistPreferences, setPreferences]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;

    const applyTheme = () => {
      const effective = resolveEffectiveTheme(preferences.theme);
      setEffectiveTheme(effective);
      root.setAttribute('data-theme', effective);
      root.setAttribute('data-color-mode', preferences.theme);
      const variables = effective === 'mobile' ? mobilePreferenceVariables(preferences.contrast) : null;
      for (const key of Object.keys(mobileCssVariables)) {
        if (variables) root.style.setProperty(key, variables[key]);
        else root.style.removeProperty(key);
      }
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
