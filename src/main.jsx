import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App.jsx';
import './presentation/theme/base.css';
import './presentation/theme/plans.css';
import './presentation/theme/members.css';
import './presentation/theme/catalog.css';
import './presentation/theme/appearance.css';
import { initSentry } from './app/initializeTelemetry.js';

// Inicialización centralizada de observabilidad con Sentry
initSentry();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
