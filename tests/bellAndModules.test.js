// ==============================================================================
// GYM VIP — Pruebas de Portal de Módulos, Campana Resiliente y Sesión/Apariencia
// ==============================================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getReadableRoleLabel,
  getUserDisplayName,
  getUserInitials,
  resolveAuthorizedModules,
  resolveModuleNavigationPlan,
} from '../src/domain/model/moduleCatalog.js';
import {
  countUnreadNotifications,
  fetchBellNotificationFeed,
  formatLimaDateTime,
  getSeenAlertsStorageKey,
  mergePartialRetryFeed,
  resolveBellSourceCapabilities,
} from '../src/domain/usecase/bellNotifications.js';

test('ModuleCatalog: auto-ingresa cuando el usuario tiene exactamente 1 módulo autorizado', () => {
  const supportUser = {
    email: 'soporte@gymvip.pe',
    roles: ['SOPORTE_PLATAFORMA'],
  };
  const plan = resolveModuleNavigationPlan(supportUser);
  assert.equal(plan.autoEnter, true);
  assert.equal(plan.modules.length, 1);
  assert.equal(plan.singleModule.id, 'supportAccount');
  assert.equal(plan.singleModule.targetView, 'support');

  const clientUser = {
    email: 'socio@gymvip.pe',
    roles: ['CLIENTE'],
  };
  const clientPlan = resolveModuleNavigationPlan(clientUser);
  assert.equal(clientPlan.modules.some((m) => m.id === 'memberPortal'), true);
});

test('ModuleCatalog: expone tarjetas múltiples para roles operativos y de gerencia', () => {
  const gerente = {
    email: 'gerente@gymvip.pe',
    firstName: 'Lucía',
    lastName: 'Mendoza',
    roles: ['GERENTE_SEDE'],
  };
  const plan = resolveModuleNavigationPlan(gerente);
  assert.equal(plan.autoEnter, false);
  const ids = plan.modules.map((m) => m.id);
  assert.ok(ids.includes('operations'));
  assert.ok(ids.includes('training'));
  assert.ok(ids.includes('finance'));
  assert.ok(ids.includes('reports'));
  assert.ok(ids.includes('catalog'));
  assert.ok(ids.includes('staff'));
  assert.equal(ids.includes('platform'), false);

  assert.equal(getReadableRoleLabel(gerente), 'Responsable de sede');
  assert.equal(getUserDisplayName(gerente), 'Lucía Mendoza');
  assert.equal(getUserInitials(gerente), 'LM');
});

test('ModuleCatalog: iniciales hacen fallback limpio al correo cuando no hay avatar ni nombre', () => {
  const onlyEmail = { email: 'auditor@gymvip.pe', roles: ['AUDITOR'] };
  assert.equal(getUserInitials(onlyEmail), 'AU');
  assert.equal(getReadableRoleLabel(onlyEmail), 'Auditor');
  const mods = resolveAuthorizedModules(onlyEmail);
  assert.deepEqual(mods.map((m) => m.id), ['reports']);
});

test('BellFeed: un fallo en una fuente conserva las alertas de las demás sin devolver 0 falso', async () => {
  const manager = {
    email: 'admin.empresa@gymvip.pe',
    roles: ['ADMIN_EMPRESA'],
    organizationId: 'org-1',
    branchId: 'branch-1',
  };

  const result = await fetchBellNotificationFeed({
    token: 'tok-123',
    user: manager,
    scope: { organizationId: 'org-1', branchId: 'branch-1' },
    adapters: {
      listClassNoticesApi: async () => ([
        { id: 'c1', classId: 'cls-9', classTitle: 'HIIT Pro', branchName: 'Sede Norte', eventType: 'RESERVADA', createdAt: '2026-11-28T15:30:00Z' },
      ]),
      listAdminOrdersApi: async () => {
        throw new Error('503 Orders Unavailable');
      },
      listCoverage: async () => ({
        content: [{ clientId: 'cl-1', fullName: 'Carlos Ruiz', documentNumber: '71234567', planName: 'VIP Anual', state: 'VENCIDO', lastIncludedDate: '2026-11-20' }],
      }),
    },
  });

  assert.equal(result.items.length, 2);
  assert.deepEqual(result.failedSources, ['orders']);
  assert.equal(result.sourceErrors.length, 1);
  assert.equal(result.sourceErrors[0].label, 'Pedidos por verificar');
  assert.match(result.items[0].detail, /Lima$/);

  const retried = await fetchBellNotificationFeed({
    token: 'tok-123',
    user: manager,
    scope: { organizationId: 'org-1', branchId: 'branch-1' },
    sourcesToLoad: result.failedSources,
    adapters: {
      listClassNoticesApi: async () => [],
      listAdminOrdersApi: async () => ({ content: [{ id: 'o-7', orderNumber: 'ORD-07', clientName: 'Ana Torres', paymentMethod: 'YAPE', totalPen: 89.5 }] }),
      listCoverage: async () => ({ content: [] }),
    },
  });

  const merged = mergePartialRetryFeed(result.items, result.failedSources, retried);
  assert.equal(merged.length, 3);
  assert.equal(countUnreadNotifications(merged, new Set(['cov_cl-1'])), 2);
});

test('BellFeed: entrenador sin permisos de recepción mantiene activa su fuente de clases', () => {
  const coach = { email: 'coach@gymvip.pe', roles: ['ENTRENADOR'] };
  const caps = resolveBellSourceCapabilities(coach);
  assert.equal(caps.canSeeClasses, true);
  assert.equal(caps.canSeeOrders, false);
  assert.equal(caps.canSeeCoverage, false);
  assert.equal(getSeenAlertsStorageKey('Coach@GymVip.pe'), 'gymvip_seen_alerts_coach@gymvip.pe');
  assert.match(formatLimaDateTime('2026-11-28T15:00:00Z'), /2026.*10:00 · Lima$/);
});

test('BellFeed: soporte autorizado tiene aviso nuevo al cambiar última actividad y no consulta para socio', async () => {
  let updatedAt = '2026-11-29T12:00:00Z';
  let calls = 0;
  const adapters = { listSupportTickets: async () => { calls++; return [{ id: 'ticket-1', subject: 'Consulta', status: 'OPEN', updatedAt }]; } };
  const load = role => fetchBellNotificationFeed({ token: 'session', user: { roles: [role] }, adapters, sourcesToLoad: ['support'] });
  const first = await load('SOPORTE_PLATAFORMA');
  assert.equal(first.items[0].targetView, 'support');
  updatedAt = '2026-11-29T13:00:00Z';
  const next = await load('SOPORTE_PLATAFORMA');
  assert.notEqual(first.items[0].id, next.items[0].id);
  assert.match(next.items[0].detail, /Lima$/);
  assert.equal((await load('CLIENTE')).items.length, 0);
  assert.equal(calls, 2);
});

test('BellFeed: SUPER_ADMIN sin empresa seleccionada omite consultas globales y pide seleccionar empresa', async () => {
  let called = false;
  const superAdmin = { email: 'root@gymvip.pe', roles: ['SUPER_ADMIN'] };
  const result = await fetchBellNotificationFeed({
    token: 'tok-sa',
    user: superAdmin,
    scope: {},
    adapters: {
      listClassNoticesApi: async () => { called = true; return []; },
      listAdminOrdersApi: async () => { called = true; return { content: [] }; },
      listCoverage: async () => { called = true; return { content: [] }; },
    },
  });
  assert.equal(called, false);
  assert.equal(result.requiresCompanySelection, true);
  assert.equal(result.items.length, 0);
});


test('BellFeed: avisos comerciales de plataforma se consultan sin empresa y sobreviven fallos operativos', async () => {
  let operationCalled = false;
  const result = await fetchBellNotificationFeed({
    token: 'qa-token', user: { roles: ['SUPER_ADMIN'] }, scope: {},
    adapters: {
      listCommercialNotices: async () => [{ id: 'notice-1', title: 'Consulta de reajuste', message: 'La empresa envió una consulta.', createdAt: '2026-11-29T12:00:00Z' }],
      listClassNoticesApi: async () => { operationCalled = true; return []; },
      listCoverage: async () => { operationCalled = true; return { content: [] }; },
      listAdminOrdersApi: async () => { operationCalled = true; return []; },
    },
  });
  assert.equal(operationCalled, false);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].targetView, 'commercialChanges');
  assert.equal(result.requiresCompanySelection, true);
});

test('BellFeed: personal inbox is available to clients, uses server read state and deduplicates commercial notice UUIDs', async () => {
  const user = { roles: ['ADMIN_EMPRESA'], organizationId: 'org' };
  const result = await fetchBellNotificationFeed({ token: 'session', user, sourcesToLoad: ['inbox', 'commercialChanges'], adapters: {
    listInbox: async () => [{ id: 'same', title: 'Condiciones', category: 'CONDICIONES_COMERCIALES', isRead: true }, { id: 'new', title: 'Aviso', isRead: false }, { id: 'archived', archived: true }],
    listCommercialNotices: async () => [{ id: 'same', title: 'Condiciones' }],
  } });
  assert.equal(result.items.length, 2);
  assert.equal(countUnreadNotifications(result.items, new Set()), 1);
  const client = await fetchBellNotificationFeed({ token: 'client', user: { roles: ['CLIENTE'] }, adapters: { listInbox: async () => [{ id: 'client-notice', title: 'Aviso personal', isRead: false }] } });
  assert.equal(client.items.length, 1); assert.equal(client.items[0].inboxId, 'client-notice');
});
test('BellFeed: follows order and coverage pagination so unread count includes entries beyond preview pages', async () => {
  const result = await fetchBellNotificationFeed({ token: 'session', user: { roles: ['RECEPCION'] }, sourcesToLoad: ['orders', 'coverage'], adapters: {
    listAdminOrdersApi: async ({ page }) => ({ content: [{ id: `order-${page}` }], totalPages: 3, last: page === 2 }),
    listCoverage: async ({ page }) => ({ content: [{ clientId: `client-${page}` }], totalPages: 2, last: page === 1 }),
  } });
  assert.equal(countUnreadNotifications(result.items, new Set()), 5);
});

test('B2B inbox notice opens the shared affiliation view for SUPER_ADMIN', async () => {
  const feed = await fetchBellNotificationFeed({ token: 'test', user: { roles: ['SUPER_ADMIN'] },
    adapters: { listInbox: async () => [{ id: 'affiliation:qa:1', category: 'AFILIACION_EMPRESA', isRead: false, title: 'Afiliación', createdAt: '2026-12-01T10:00:00Z' }] } });
  assert.equal(feed.items.find(item => item.inboxId === 'affiliation:qa:1')?.targetView, 'platformRequests');
});

test('SUPER_ADMIN keeps global entry and unlocks management areas only for selected company', () => {
  const actor = {roles:['SUPER_ADMIN']};
  assert.deepEqual(resolveAuthorizedModules(actor).map(m=>m.id), ['platform']);
  const modules=resolveAuthorizedModules(actor,{organizationId:'selected'}).map(m=>m.id);
  for(const area of ['platform','operations','finance','reports','staff','training','catalog','communications']) assert.ok(modules.includes(area),area);
});
