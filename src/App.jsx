// ==============================================================================
// GYM VIP — Punto de Entrada de la Aplicación React
// ==============================================================================

import React, { useMemo } from 'react';
import { ThemeProvider as MuiThemeProvider, CssBaseline } from '@mui/material';
import { AuthProvider } from './contexts/AuthContext';
import { PreferencesProvider } from './contexts/PreferencesContext';
import { ThemeProvider, useThemePreferences } from './contexts/ThemeContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { AppRoutes } from './routes/AppRoutes';
import { SentryErrorBoundary } from './components/common/SentryErrorBoundary';
import BrowserPrivacy from './components/common/BrowserPrivacy';
import AccountActivationPage from './pages/auth/AccountActivationPage';
import gymVipMuiTheme, { createGymVipMuiTheme } from './shared/theme/gymVipMuiTheme';

function ThemedWorkspaceShell() {
  const { effectiveTheme, preferences } = useThemePreferences();
  const muiTheme = useMemo(
    () => createGymVipMuiTheme(effectiveTheme, preferences?.contrast || 'normal'),
    [effectiveTheme, preferences?.contrast]
  );

  return (
    <MuiThemeProvider theme={muiTheme}>
      <CssBaseline />
      <NotificationProvider>
        <AppRoutes />
        <BrowserPrivacy />
      </NotificationProvider>
    </MuiThemeProvider>
  );
}

export default function App() {
  if (['/activar-cuenta', '/restablecer-contrasena'].includes(window.location.pathname)) {
    return (
      <MuiThemeProvider theme={gymVipMuiTheme}>
        <BrowserPrivacy />
        <AccountActivationPage recovery={window.location.pathname === '/restablecer-contrasena'} />
      </MuiThemeProvider>
    );
  }
  return (
    <SentryErrorBoundary section="Sistema Central GYM VIP">
      <AuthProvider>
        <PreferencesProvider>
          <ThemeProvider>
            <ThemedWorkspaceShell />
          </ThemeProvider>
        </PreferencesProvider>
      </AuthProvider>
    </SentryErrorBoundary>
  );
}
