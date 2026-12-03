import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessRoute, resolveRouteDecision, routeScope } from '../src/domain/policy/routePolicies.js';
import { ROLE_PERMISSION_MAP } from '../src/domain/policy/permissionsService.js';
import { PATH_VIEW_MAP, resolveViewFromPath } from '../src/app/routes/routeConfig.js';

for (const role of Object.keys(ROLE_PERMISSION_MAP)) {
  test(`routing policy: ${role} and ROLE_ alias use the same policy for every URL`, () => {
    for (const view of new Set(Object.values(PATH_VIEW_MAP))) {
      const user = { roles: [role] };
      assert.equal(canAccessRoute(user, view), canAccessRoute({ roles: [`ROLE_${role}`] }, view), view);
      assert.equal(resolveRouteDecision(user, view).allowed, canAccessRoute(user, view), view);
    }
    assert.equal(canAccessRoute({ roles: [role] }, 'profile'), role !== 'CLIENTE');
    if (role !== 'SUPER_ADMIN') assert.equal(canAccessRoute({ roles: [role] }, 'platformRequests'), false);
    for (const flag of ['firstAccessPasswordRequired', 'directoryOnly', 'mfaEnrollmentRequired']) {
      assert.equal(resolveRouteDecision({ roles: [role], [flag]: true }, 'profile').blocked, true, flag);
    }
  });
}

test('URL resolution rejects unknown paths and import alias uses the import permission', () => {
  assert.equal(resolveViewFromPath('/does-not-exist'), 'notFound');
  assert.equal(resolveRouteDecision({roles:['RECEPCION']}, 'clients', '/miembros/importar').allowed, false);
  assert.equal(resolveRouteDecision({roles:['GERENTE_SEDE']}, 'clients', '/miembros/importar').allowed, true);
});

test('operational roles retain their existing destinations without gaining platform access', () => {
  const destinations = { SUPER_ADMIN: 'platformDashboard', SOPORTE_PLATAFORMA: 'support',
    ADMIN_EMPRESA: 'clients', GERENTE_GENERAL: 'branches', GERENTE_SEDE: 'staff', RECEPCION: 'memberships',
    CAJERO: 'cash', RECURSOS_HUMANOS: 'hr', ENTRENADOR: 'classes', ENTRENADOR_JEFE: 'classes',
    AUDITOR_EMPRESA: 'reports', CONTADOR: 'cash', INVENTARIO: 'inventory', COMPRAS: 'purchasing',
    MARKETING: 'profile', ATENCION_CLIENTE: 'clients', MANTENIMIENTO: 'incidents',
    ADMIN: 'dataImport', GERENTE: 'reports', AUDITOR: 'incidents' };
  for (const [role, view] of Object.entries(destinations)) {
    assert.equal(canAccessRoute({ roles: [role] }, view), true, `${role}: ${view}`);
  }
});

test('revoked permissions affect direct entry and programmatic navigation immediately', () => {
  const granted = { roles: ['ADMIN_EMPRESA'], permissions: ['members.read', 'members.import'] };
  assert.equal(canAccessRoute(granted, 'clients'), true);
  assert.equal(canAccessRoute(granted, 'dataImport'), true);
  const revoked = { ...granted, permissions: [] };
  assert.equal(canAccessRoute(revoked, 'clients'), false);
  assert.equal(resolveRouteDecision(revoked, 'dataImport').view, 'forbidden');
  assert.equal(resolveRouteDecision({ roles: ['AUDITOR_EMPRESA'], permissions: [] }, 'reports').view, 'forbidden');
});

test('authentication gates precede route navigation and restricted account destinations remain stable', () => {
  assert.equal(canAccessRoute(null, 'profile'), false);
  for (const flag of ['firstAccessPasswordRequired','directoryOnly','mfaEnrollmentRequired']) {
    assert.equal(resolveRouteDecision({roles:['SUPER_ADMIN'],[flag]:true}, 'platformDashboard').blocked, true);
  }
  assert.equal(resolveRouteDecision({roles:['SOPORTE_PLATAFORMA']}, 'clients').view, 'support');
  assert.equal(resolveRouteDecision({roles:['AUDITOR_EMPRESA']}, 'cash').view, 'reports');
  assert.equal(canAccessRoute({roles:['ENTRENADOR']}, 'clients'), true);
  assert.equal(canAccessRoute({roles:['ENTRENADOR']}, 'cash'), false);
  assert.equal(routeScope('classes').branch, true);
  assert.equal(routeScope('platformDashboard').company, false);
});
