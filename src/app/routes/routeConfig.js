// ==============================================================================
// GYM VIP — Configuración y Mapeo Central de Rutas de la Aplicación SPA
// Define las rutas visibles del navegador y su correspondencia con vistas
// ==============================================================================

/**
 * Mapeo de rutas visibles del navegador hacia identificadores de vistas internas.
 * Se diferencian estrictamente de los endpoints /api/v1 del backend.
 */
export const PATH_VIEW_MAP = {
  '/soporte': 'support',
  '/condiciones-comerciales': 'commercialChanges',
  '/': 'home',
  '/login': 'home',
  '/modulos': 'modules',
  '/inicio': 'home',
  '/home': 'home',
  '/operaciones': 'memberships',
  '/miembros': 'clients',
  '/miembros/importar': 'clients',
  '/planes': 'plans',
  '/suplementos': 'supplements',
  '/pedidos-suplementos': 'supplementOrders',
  '/promociones': 'promotions',
  '/vigencias': 'coverage',
  '/verificacion': 'verification',
  '/asistencias': 'attendance',
  '/agenda-asistencias': 'attendance',
  '/membresias': 'memberships',
  '/cobros': 'memberships',
  '/recordatorios': 'reminders',
  '/respuestas-frecuentes': 'faq',
  '/areas': 'facilities',
  '/instalaciones': 'facilities',
  '/empresas': 'branches',
  '/sedes': 'branches',
  '/rrhh': 'hr',
  '/inventario': 'inventory',
  '/compras': 'purchasing',
  '/cajas': 'cash',
  '/clases': 'classes',
  '/fidelizacion': 'loyalty',
  '/integraciones': 'integrations',
  '/observabilidad': 'monitoring',
  '/configuracion/privacidad': 'privacyRequests',
  '/comunicaciones': 'communications',
  '/personal': 'staff',
  '/configuracion': 'settings',
  '/configuracion/importar-datos': 'dataImport',
  '/importar-datos': 'dataImport',
  '/mi-perfil': 'profile',
  '/perfil': 'profile',
  '/reportes': 'reports',
  '/incidencias': 'incidents',
  '/plataforma': 'platformDashboard',
  '/plataforma/resumen': 'platformDashboard',
  '/plataforma/solicitudes': 'platformRequests',
  '/plataforma/licencias': 'platformLicenses',
  '/plataforma/simulador': 'platformSimulator',
  '/perfil-comercial': 'commercialProfile',
  '/401': 'unauthorized',
  '/403': 'forbidden',
  '/404': 'notFound',
  '/500': 'serverError',
};

/**
 * Mapeo canónico de identificadores de vista hacia URLs limpias en español.
 */
export const VIEW_PATH_MAP = {
  support: '/soporte',
  commercialChanges: '/condiciones-comerciales',
  home: '/inicio',
  modules: '/modulos',
  clients: '/miembros',
  operations: '/operaciones',
  plans: '/planes',
  supplements: '/suplementos',
  supplementOrders: '/pedidos-suplementos',
  promotions: '/promociones',
  facilities: '/areas',
  branches: '/empresas',
  hr: '/rrhh',
  inventory: '/inventario',
  purchasing: '/compras',
  cash: '/cajas',
  classes: '/clases',
  loyalty: '/fidelizacion',
  integrations: '/integraciones',
  monitoring: '/observabilidad',
  privacyRequests: '/configuracion/privacidad',
  coverage: '/vigencias',
  verification: '/verificacion',
  attendance: '/asistencias',
  memberships: '/cobros',
  reminders: '/recordatorios',
  faq: '/respuestas-frecuentes',
  communications: '/comunicaciones',
  staff: '/personal',
  settings: '/configuracion',
  dataImport: '/configuracion/importar-datos',
  profile: '/mi-perfil',
  reports: '/reportes',
  incidents: '/incidencias',
  platformDashboard: '/plataforma/resumen',
  platformRequests: '/plataforma/solicitudes',
  platformLicenses: '/plataforma/licencias',
  platformSimulator: '/plataforma/simulador',
  commercialProfile: '/perfil-comercial',
  unauthorized: '/401',
  forbidden: '/403',
  notFound: '/404',
  serverError: '/500',
};

/**
 * Resuelve el identificador de vista interna a partir del pathname del navegador.
 * Normaliza trailing slashes y casos de mayúsculas/minúsculas.
 * @param {string} pathname
 * @returns {string} ID de vista ('home', 'clients', etc.)
 */
export function resolveViewFromPath(pathname) {
  if (!pathname || typeof pathname !== 'string') {
    return 'home';
  }
  const clean = pathname.toLowerCase().replace(/\/$/, '') || '/';
  return PATH_VIEW_MAP[clean] || 'notFound';
}
