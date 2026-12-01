// ==============================================================================
// GYM VIP — Configuración Pública de Entorno (Frontend)
// ==============================================================================

export function normalizeApiBaseUrl(raw = '') {
  const value = String(raw).trim().replace(/\/+$/, '').replace(/\/api\/v1$/, '');
  if (!value) return '';
  const invalid = () => new Error('Revisa la configuración de la URL de API.');
  if (/^\/(?!\/)/.test(value)) {
    if (/[?#\\]/.test(value)) throw invalid();
    return value;
  }
  let url;
  try { url = new URL(value); } catch { throw invalid(); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw invalid();
  return value;
}

const publicSiteUrl = (import.meta.env?.VITE_PUBLIC_SITE_URL || 'https://gymvip.vercel.app').replace(/\/+$/, '');

export const config = {
  apiBaseUrl: normalizeApiBaseUrl(import.meta.env?.VITE_API_BASE_URL || (typeof process !== 'undefined' && process.env?.VITE_API_BASE_URL) || ''),
  appName: 'GYM VIP - VIP CENTER FIT',
  grafanaUrl: import.meta.env?.VITE_GRAFANA_URL || '',
  publicSiteUrl,
  publicDirectoryUrl: `${publicSiteUrl}/gimnasios/`,
  sunatRucHelpUrl: 'https://www.gob.pe/institucion/sunat/pages/565-consultar-el-estado-del-ruc',
  version: '1.0.0 (Base Acosta)',
};

export default config;
