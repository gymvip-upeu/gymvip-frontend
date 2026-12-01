import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import './theme/plans.css';
import './theme/members.css';
import './theme/catalog.css';
import './theme/appearance.css';
import { initSentry } from './config/sentry';

// Inicialización centralizada de observabilidad con Sentry
initSentry();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
