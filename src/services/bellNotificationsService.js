// ==============================================================================
// GYM VIP — Agregador Resiliente de Campana Operativa (Multi-fuente y Contexto)
// Garantiza aislamiento de fallos por fuente, timestamps America/Lima y lectura por usuario
// ==============================================================================

import { hasPermission, normalizeRoleCode, ROLE_PERMISSION_MAP } from '../security/permissionsService.js';

const OPERATIONAL_BELL_ROLES = new Set([
  'SUPER_ADMIN', 'ADMIN', 'ADMIN_EMPRESA', 'GERENTE', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'RECEPCION', 'CAJERO',
]);

export function isGlobalPlatformActor(user) {
  return (user?.roles || []).some((role) => normalizeRoleCode(role) === 'SUPER_ADMIN');
}

function canOperateBellRole(user) {
  return (user?.roles || []).some((role) => OPERATIONAL_BELL_ROLES.has(normalizeRoleCode(role)));
}

async function allPages(fetchPage) {
  const items = []; let page = 0;
  while (true) {
    const payload = await fetchPage(page);
    const content = Array.isArray(payload) ? payload : payload?.content || [];
    items.push(...content);
    if (!content.length || Array.isArray(payload) || payload?.last !== false && !(payload?.totalPages > page + 1)) break;
    page += 1;
  }
  return { content: items };
}

export function getSeenAlertsStorageKey(email) {
  if (email && typeof email === 'string' && email.trim()) {
    return `gymvip_seen_alerts_${email.trim().toLowerCase()}`;
  }
  return 'gymvip_seen_alerts_default';
}

export function readSeenAlertIds(email) {
  try {
    const raw = localStorage.getItem(getSeenAlertsStorageKey(email));
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

export function writeSeenAlertIds(email, seenSet) {
  try {
    localStorage.setItem(getSeenAlertsStorageKey(email), JSON.stringify(Array.from(seenSet)));
  } catch {
    // Sin persistencia disponible en modo restringido
  }
}

export function formatLimaDateTime(raw) {
  if (!raw) return 'Hora Lima no disponible';
  const normalized = /[zZ]|[+-]\d{2}:?\d{2}$/.test(String(raw)) ? String(raw) : `${raw}Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return `${String(raw).replace('T', ' ').slice(0, 16)} · Lima`;
  }
  return `${parsed.toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })} · Lima`;
}

function formatCoverageDate(raw) {
  if (!raw) return 'Sin fecha';
  try {
    return new Date(`${raw}T00:00:00Z`).toLocaleDateString('es-PE', { timeZone: 'UTC' });
  } catch {
    return String(raw);
  }
}

export function resolveBellSourceCapabilities(user) {
  if (!user) {
    return { canSeeCoverage: false, canSeeOrders: false, canSeeClasses: false, canSeeCommercialChanges: false, canSeeSupport: false };
  }
  const canOperate = canOperateBellRole(user);
  return {
    canSeeCoverage: canOperate || hasPermission(user, 'memberships.read'),
    canSeeOrders: canOperate || hasPermission(user, 'orders.dispatch'),
    canSeeClasses: hasPermission(user, 'training.classes.notifications'),
    canSeeCommercialChanges: (user.roles || []).some(role => ['SUPER_ADMIN', 'ADMIN_EMPRESA', 'ADMIN'].includes(normalizeRoleCode(role))),
    canSeeSupport: (user.roles || []).some(role => normalizeRoleCode(role) !== 'CLIENTE' && ROLE_PERMISSION_MAP[normalizeRoleCode(role)]),
  };
}

export async function fetchBellNotificationFeed({
  token,
  user,
  scope = {},
  adapters,
  sourcesToLoad = null,
}) {
  const caps = resolveBellSourceCapabilities(user);
  const organizationId = scope?.organizationId || (isGlobalPlatformActor(user) ? '' : user?.organizationId) || '';
  const branchId = scope?.branchId || (isGlobalPlatformActor(user) ? '' : user?.branchId) || '';

  const requiresCompanySelection = isGlobalPlatformActor(user) && !organizationId;

  const enabledSources = [];
  if (user && typeof adapters.listInbox === 'function' && (!sourcesToLoad || sourcesToLoad.includes('inbox'))) {
    enabledSources.push({ key: 'inbox', label: 'Bandeja personal', run: () => adapters.listInbox(token) });
  }
  if (caps.canSeeSupport && typeof adapters.listSupportTickets === 'function' && (!sourcesToLoad || sourcesToLoad.includes('support'))) {
    enabledSources.push({ key: 'support', label: 'Solicitudes de soporte', run: () => adapters.listSupportTickets(token) });
  }
  if (caps.canSeeCommercialChanges && typeof adapters.listCommercialNotices === 'function' && (!sourcesToLoad || sourcesToLoad.includes('commercialChanges'))) {
    enabledSources.push({
      key: 'commercialChanges',
      label: 'Condiciones comerciales',
      run: () => adapters.listCommercialNotices(token),
    });
  }
  if (!requiresCompanySelection && caps.canSeeClasses && (!sourcesToLoad || sourcesToLoad.includes('classNotices'))) {
    enabledSources.push({
      key: 'classNotices',
      label: 'Avisos de reservas y clases',
      run: () => adapters.listClassNoticesApi(token, { organizationId, branchId }),
    });
  }
  if (!requiresCompanySelection && caps.canSeeOrders && (!sourcesToLoad || sourcesToLoad.includes('orders'))) {
    enabledSources.push({
      key: 'orders',
      label: 'Pedidos por verificar',
      run: () => allPages(page => adapters.listAdminOrdersApi({ status: 'PAGADO_POR_VERIFICAR', page, size: 100, ...(organizationId ? { organizationId } : {}), ...(branchId ? { branchId } : {}) }, token)),
    });
  }
  if (!requiresCompanySelection && caps.canSeeCoverage && (!sourcesToLoad || sourcesToLoad.includes('coverage'))) {
    enabledSources.push({
      key: 'coverage',
      label: 'Vigencias por vencer',
      run: () => allPages(page => adapters.listCoverage({ state: 'ALERTAS', page, size: 100, ...(organizationId ? { organizationId } : {}), ...(branchId ? { branchId } : {}) }, token)),
    });
  }

  if (enabledSources.length === 0) {
    return { items: [], sourceErrors: [], failedSources: [], succeededSources: [], requiresCompanySelection };
  }

  const settled = await Promise.allSettled(enabledSources.map((src) => src.run()));

  const commercialItems = [];
  const inboxItems = [];
  let inboxUnreadCount = null;
  const supportItems = [];
  const classItems = [];
  const orderItems = [];
  const coverageItems = [];
  const sourceErrors = [];
  const failedSources = [];
  const succeededSources = [];

  settled.forEach((result, idx) => {
    const source = enabledSources[idx];
    if (result.status !== 'fulfilled') {
      failedSources.push(source.key);
      sourceErrors.push({
        source: source.key,
        label: source.label,
        message: result.reason?.message || `No se pudo consultar ${source.label.toLowerCase()}.`,
      });
      return;
    }

    succeededSources.push(source.key);
    const payload = result.value;

    if (source.key === 'inbox') {
      if (Number.isSafeInteger(payload?.unreadCount) && payload.unreadCount >= 0) inboxUnreadCount = payload.unreadCount;
      for (const item of Array.isArray(payload) ? payload : Array.isArray(payload?.items) ? payload.items : []) {
        if (item.archived) continue;
        inboxItems.push({ id: `inbox_${item.id}`, inboxId: item.id, isRead: item.isRead === true, source: 'inbox', kind: 'INBOX', title: item.title || 'Aviso personal', subtitle: item.message || '', badgeLabel: item.category || 'Aviso', badgeVariant: 'gold', detail: formatLimaDateTime(item.createdAt), targetView: item.category === 'AFILIACION_EMPRESA' && isGlobalPlatformActor(user) ? 'platformRequests' : item.category === 'SOPORTE' ? 'support' : item.category === 'CONDICIONES_COMERCIALES' ? 'commercialChanges' : undefined, actionLabel: 'Revisar' });
      }
    }

    if (source.key === 'support') {
      for (const item of Array.isArray(payload) ? payload : []) {
        const activity = item.updatedAt || item.createdAt;
        supportItems.push({
          id: `support_${item.id}_${activity || item.status}`,
          source: 'support', kind: 'SUPPORT',
          title: item.subject || 'Solicitud de soporte',
          subtitle: ({ OPEN: 'Abierta', IN_PROGRESS: 'En atención', RESOLVED: 'Resuelta' })[item.status] || 'Actualización de soporte',
          badgeLabel: 'Soporte', badgeVariant: item.status === 'RESOLVED' ? 'success' : 'warning',
          detail: formatLimaDateTime(activity), targetView: 'support', actionLabel: 'Revisar solicitud',
        });
      }
    }

    if (source.key === 'commercialChanges') {
      for (const item of Array.isArray(payload) ? payload : []) {
        commercialItems.push({
          id: 'inbox_' + item.id,
          inboxId: item.id,
          source: 'commercialChanges',
          kind: 'COMMERCIAL',
          title: item.title || 'Actualización de condiciones comerciales',
          subtitle: item.message || '',
          badgeLabel: 'Condiciones',
          badgeVariant: 'warning',
          detail: formatLimaDateTime(item.createdAt),
          targetView: 'commercialChanges',
          actionLabel: 'Revisar condiciones',
        });
      }
    }
    if (source.key === 'classNotices') {
      const list = Array.isArray(payload) ? payload : [];
      const eventLabels = {
        RESERVADA: 'Reserva confirmada',
        LISTA_ESPERA: 'Lista de espera',
        PROMOVIDA: 'Cupo liberado y asignado',
        CANCELADA: 'Reserva cancelada',
      };
      for (const item of list) {
        classItems.push({
          id: `class_${item.id}`,
          source: 'classNotices',
          kind: 'CLASS',
          title: item.classTitle || 'Clase grupal',
          subtitle: item.branchName || 'Sede asignada',
          badgeLabel: eventLabels[item.eventType] || 'Reserva de clase',
          badgeVariant: item.eventType === 'CANCELADA' ? 'warning' : 'gold',
          detail: formatLimaDateTime(item.createdAt),
          targetView: 'classes',
          actionLabel: 'Ver reservas',
          classId: item.classId,
          requiredPermission: 'training.classes.roster',
        });
      }
    }

    if (source.key === 'orders') {
      const orderList = Array.isArray(payload?.content)
        ? payload.content
        : Array.isArray(payload)
          ? payload
          : [];
      for (const ord of orderList) {
        orderItems.push({
          id: `ord_${ord.id}`,
          source: 'orders',
          kind: 'ORDER',
          title: `Pedido ${ord.orderNumber} por verificar`,
          subtitle: `${ord.clientName || 'Socio'} · ${ord.paymentMethod || 'Pago QR'}`,
          badgeLabel: 'PAGO QR',
          badgeVariant: 'gold',
          detail: `Total S/ ${Number(ord.totalPen || 0).toFixed(2)}`,
          targetView: 'supplementOrders',
          actionLabel: 'Revisar Pago',
          requiredPermission: 'orders.dispatch',
        });
      }
    }

    if (source.key === 'coverage') {
      const covList = Array.isArray(payload?.content) ? payload.content : [];
      for (const item of covList) {
        coverageItems.push({
          id: `cov_${item.clientId}`,
          source: 'coverage',
          kind: 'COVERAGE',
          title: item.clientName || item.fullName || 'Socio',
          subtitle: `DNI: ${item.documentNumber || '—'} · Plan: ${item.planName || 'General'}`,
          badgeLabel: item.state === 'VENCIDO' ? 'VENCIDO' : `Vence en ${item.daysRemaining}d`,
          badgeVariant: item.state === 'VENCIDO' ? 'danger' : 'warning',
          detail: `Límite: ${formatCoverageDate(item.lastIncludedDate)}`,
          targetView: 'coverage',
          actionLabel: 'Gestionar',
          requiredPermission: 'memberships.read',
        });
      }
    }
  });

  const inboxIds = new Set(inboxItems.map(item => String(item.inboxId)));
  const uniqueCommercial = commercialItems.filter(item => !inboxIds.has(String(item.inboxId)));
  const uniqueClasses = classItems.filter(item => !inboxIds.has(item.id.slice('class_'.length)));
  return {
    items: [...inboxItems, ...supportItems, ...uniqueCommercial, ...uniqueClasses, ...orderItems, ...coverageItems],
    sourceErrors,
    failedSources,
    succeededSources,
    requiresCompanySelection,
    inboxUnreadCount,
  };
}

export function mergePartialRetryFeed(previousItems, failedSourceKeys, retryResult) {
  const retrySet = new Set(failedSourceKeys);
  const kept = previousItems.filter((item) => !retrySet.has(item.source));
  return [...retryResult.items, ...kept];
}

export function countUnreadNotifications(items, seenIdsSet) {
  if (!Array.isArray(items) || items.length === 0) return 0;
  return new Set(items.filter((item) => item?.id && !item.isRead && !seenIdsSet.has(item.id)).map(item => item.id)).size;
}
