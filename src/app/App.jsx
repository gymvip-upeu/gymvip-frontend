// ==============================================================================
// GYM VIP — Punto de Entrada de la Aplicación React
// ==============================================================================

import { createApplication } from '../di/createApplication.js';
import { ApplicationProvider } from '../presentation/contexts/ApplicationContext.jsx';
import React, { useMemo } from 'react';
import { ThemeProvider as MuiThemeProvider, CssBaseline } from '@mui/material';
import { AuthProvider, useAuth } from '../presentation/contexts/AuthContext.jsx';
import { PreferencesProvider } from '../presentation/contexts/PreferencesContext.jsx';
import { ThemeProvider, useThemePreferences } from '../presentation/contexts/ThemeContext.jsx';
import { NotificationProvider } from '../presentation/contexts/NotificationContext.jsx';
import { AppRoutes } from './routes/AppRoutes.jsx';
import { SentryErrorBoundary } from '../presentation/components/common/SentryErrorBoundary.jsx';
import BrowserPrivacy from '../presentation/components/common/BrowserPrivacy.jsx';
import AccountActivationPage from '../presentation/pages/auth/AccountActivationPage.jsx';
import gymVipMuiTheme, { createGymVipMuiTheme } from '../presentation/theme/gymVipMuiTheme.js';

function ThemedWorkspaceShell() {
  const { user } = useAuth();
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
        <BrowserPrivacy floating={!user} />
      </NotificationProvider>
    </MuiThemeProvider>
  );
}

const application = createApplication();
export default function App() {
  return <ApplicationProvider services={application}><ApplicationContent /></ApplicationProvider>;
}

function ApplicationContent() {
  if (['/activar-cuenta', '/restablecer-contrasena'].includes(window.location.pathname)) {
    return (
      <MuiThemeProvider theme={gymVipMuiTheme}>
        <AccountActivationPage recovery={window.location.pathname === '/restablecer-contrasena'} />
        <BrowserPrivacy />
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
