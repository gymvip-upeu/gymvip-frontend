import test from 'node:test';
import assert from 'node:assert/strict';
import * as policy from '../src/domain/model/validation/staffValidator.js';

const roles = [
  { code: 'RECEPCION', privileged: false },
  { code: 'GERENTE_GENERAL', privileged: false },
  { code: 'GERENTE', privileged: false },
  { code: 'ADMIN_EMPRESA', privileged: true },
  { code: 'SUPER_ADMIN', privileged: true },
  { code: 'SOPORTE_PLATAFORMA', privileged: true },
  { code: 'FUTURE_PRIVILEGED', privileged: true },
];

test('own staff identity uses account IDs despite a stale email and falls back to normalized email for legacy payloads', () => {
  assert.equal(typeof policy.isCurrentStaffAccount, 'function');
  assert.equal(policy.isCurrentStaffAccount({ id: 'same', email: 'current@example.test' }, { id: 'same', email: 'previous@example.test' }), true);
  assert.equal(policy.isCurrentStaffAccount({ id: 'first', email: 'same@example.test' }, { id: 'other', email: 'same@example.test' }), false);
  assert.equal(policy.isCurrentStaffAccount({ email: '  Owner@Example.Test ' }, { id: 'legacy', email: 'owner@example.test' }), true);
  assert.equal(policy.isCurrentStaffAccount({}, {}), false);
  assert.equal(policy.isCurrentStaffAccount(null, { id: 'account' }), false);
});

test('ordinary creation rejects known privileged roles before POST staff', () => {
  for (const role of ['ADMIN_EMPRESA', 'SUPER_ADMIN', 'SOPORTE_PLATAFORMA']) {
    assert.ok(policy.validateStaffCreation('staff@example.test', 'fixture-password', role).some(message => /privilegi/i.test(message)));
  }
});

test('ordinary selectors honor API privileged metadata and preserve authorized operational aliases', () => {
  assert.equal(typeof policy.ordinaryAssignableStaffRoles, 'function');
  assert.deepEqual(policy.ordinaryAssignableStaffRoles(roles).map(role => role.code), ['RECEPCION', 'GERENTE_GENERAL', 'GERENTE']);
  assert.deepEqual(policy.ordinaryAssignableStaffRoles([{ code: 'ADMIN_EMPRESA', privileged: false }, { code: 'RECEPCION' }]).map(role => role.code), ['RECEPCION']);
});

test('ordinary edit rejects privilege promotion and demotion including a nonprimary privileged role', () => {
  assert.equal(typeof policy.validateOrdinaryStaffRole, 'function');
  assert.equal(policy.validateOrdinaryStaffRole('RECEPCION', roles, ['GERENTE']), '');
  for (const [target, current] of [['ADMIN_EMPRESA', ['RECEPCION']], ['RECEPCION', ['ADMIN_EMPRESA']], ['RECEPCION', ['ENTRENADOR', 'SUPER_ADMIN']], ['RECEPCION', ['ADMIN']]]) {
    assert.match(policy.validateOrdinaryStaffRole(target, roles, current), /Privilegios/);
  }
  assert.match(policy.validateOrdinaryStaffRole('NOT_ASSIGNED', roles), /autorizado/);
});
