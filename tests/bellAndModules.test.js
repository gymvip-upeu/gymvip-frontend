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
} from '../src/services/moduleCatalog.js';
import {
  countUnreadNotifications,
  fetchBellNotificationFeed,
  formatLimaDateTime,
  getSeenAlertsStorageKey,
  mergePartialRetryFeed,
  resolveBellSourceCapabilities,
} from '../src/services/bellNotificationsService.js';

test('ModuleCatalog: auto-ingresa cuando el usuario tiene exactamente 1 módulo autorizado', () => {
  const supportUser = {
    email: 'soporte@gymvip.pe',
    roles: ['SOPORTE_PLATAFORMA'],
  };
  const plan = resolveModuleNavigationPlan(supportUser);
  assert.equal(plan.autoEnter, true);
  assert.equal(plan.modules.length, 1);
  assert.equal(plan.singleModule.id, 'platform');
  assert.equal(plan.singleModule.targetView, 'integrations');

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
