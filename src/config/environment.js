// ==============================================================================
// GYM VIP — Configuración Pública de Entorno (Frontend)
// ==============================================================================

// Deployment URLs are public configuration, but may receive Bearer requests.
// Only Vite's boolean DEV flag enables HTTP for normalized loopback hosts.
export function normalizeDeploymentUrl(raw = '', { isDev = false, allowRelative = false } = {}) {
  const invalid = () => new Error('Revisa la configuración de las URLs de despliegue.');
  if (typeof raw !== 'string') throw invalid();
  const value = raw.trim();
  const hasControl = [...value].some(character => character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127);
  if (/[?#\\]/.test(value) || hasControl) throw invalid();
  if (allowRelative === true && (value === '' || /^\/(?!\/)/.test(value))) {
    return value.replace(/\/+$/, '');
  }
  if (!/^https?:\/\//i.test(value)) throw invalid();
  let url;
  try { url = new URL(value); } catch { throw invalid(); }
  const authority = value.slice(value.indexOf('://') + 3).split('/')[0];
  if (url.username || url.password || authority.includes('@')) throw invalid();
  const loopback = url.hostname === 'localhost' || url.hostname === '[::1]' || /^127(?:\.\d{1,3}){3}$/.test(url.hostname);
  if (url.protocol !== 'https:' && !(isDev === true && url.protocol === 'http:' && loopback)) throw invalid();
  return value.replace(/\/+$/, '');
}

export function normalizeApiBaseUrl(raw = '', { isDev = false } = {}) {
  return normalizeDeploymentUrl(raw, { isDev, allowRelative: true }).replace(/\/api\/v1$/, '');
}

const isDevelopment = import.meta.env?.DEV === true;
const publicSiteUrl = normalizeDeploymentUrl(import.meta.env?.VITE_PUBLIC_SITE_URL || 'https://gymvip.vercel.app', { isDev: isDevelopment });

export const config = {
  apiBaseUrl: normalizeApiBaseUrl(import.meta.env?.VITE_API_BASE_URL || (typeof process !== 'undefined' && process.env?.VITE_API_BASE_URL) || '', { isDev: isDevelopment }),
  appName: 'GYM VIP - VIP CENTER FIT',
  grafanaUrl: import.meta.env?.VITE_GRAFANA_URL || '',
  publicSiteUrl,
  publicDirectoryUrl: `${publicSiteUrl}/gimnasios/`,
  sunatRucHelpUrl: 'https://www.gob.pe/institucion/sunat/pages/565-consultar-el-estado-del-ruc',
  version: '1.0.0 (Base Acosta)',
};

export default config;
