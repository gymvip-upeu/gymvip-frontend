import test from 'node:test';
import assert from 'node:assert/strict';
import { canOperateBusinessScope } from '../src/domain/policy/permissionsService.js';

const scope = { organizationId: 'company-qa', branchId: 'branch-qa' };
const dispatch = 'orders.dispatch';
const receive = 'supplements.stock.receive';

test('platform roles cannot operate even with a corporate role and explicit permissions', () => {
  for (const roles of [['SUPER_ADMIN'], ['ROLE_SUPER_ADMIN', 'ADMIN'], ['SOPORTE_PLATAFORMA'], ['ROLE_SOPORTE_PLATAFORMA', 'ROLE_GERENTE_SEDE'], ['ADMIN_EMPRESA', 'SUPER_ADMIN', 'SOPORTE_PLATAFORMA']]) {
    const account = { roles, permissions: [dispatch, receive] };
    assert.equal(canOperateBusinessScope(account, dispatch, scope), false);
    assert.equal(canOperateBusinessScope(account, receive, scope), false);
  }
});

test('operational permission preserves canonical roles, prefixes, and historical aliases', () => {
  for (const role of ['ADMIN_EMPRESA', 'ADMIN', 'GERENTE_GENERAL', 'GERENTE', 'ROLE_GERENTE_SEDE']) {
    assert.equal(canOperateBusinessScope({ roles: [role] }, dispatch, scope), true);
    assert.equal(canOperateBusinessScope({ roles: [role] }, receive, scope), true);
  }
  assert.equal(canOperateBusinessScope({ roles: ['RECEPCION'] }, dispatch, scope), true);
  assert.equal(canOperateBusinessScope({ roles: ['RECEPCION'] }, receive, scope), false);
  assert.equal(canOperateBusinessScope({ roles: ['INVENTARIO'] }, receive, scope), true);
});

test('explicit permissions remain authoritative and do not grow from a role fallback', () => {
  assert.equal(canOperateBusinessScope({ roles: ['ADMIN_EMPRESA'], permissions: [] }, dispatch, scope), false);
  assert.equal(canOperateBusinessScope({ roles: ['ADMIN'], permissions: [dispatch] }, receive, scope), false);
  assert.equal(canOperateBusinessScope({ roles: ['ADMIN'], permissions: [receive] }, receive, scope), true);
});

test('operational actions require a session and explicit company and branch', () => {
  const account = { roles: ['ADMIN_EMPRESA'], permissions: [dispatch] };
  for (const missing of [undefined, {}, { organizationId: 'company-qa' }, { branchId: 'branch-qa' }, { organizationId: '', branchId: 'branch-qa' }]) {
    assert.equal(canOperateBusinessScope(account, dispatch, missing), false);
  }
  assert.equal(canOperateBusinessScope(null, dispatch, scope), false);
});
