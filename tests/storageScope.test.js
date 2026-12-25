import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUserStorageScope,
  getScopedStorageKey,
} from '../src/domain/policy/storageScope.js';

test('buildUserStorageScope devuelve null sin usuario identificable', () => {
  assert.equal(buildUserStorageScope(null), null);
  assert.equal(buildUserStorageScope(undefined), null);
  assert.equal(buildUserStorageScope({}), null);
  assert.equal(buildUserStorageScope({ organizationId: 'org-1' }), null);
});

test('getScopedStorageKey no hace fallback a clave global sin sesión', () => {
  assert.equal(getScopedStorageKey('gymvip_custom_reports', null), null);
  assert.equal(getScopedStorageKey('gymvip_custom_reports', {}), null);
  assert.equal(
    getScopedStorageKey('gymvip_custom_reports', { organizationId: 'org-1', branchId: 's1' }),
    null,
  );
});

test('getScopedStorageKey aísla por usuario, empresa y sede', () => {
  const kA1 = getScopedStorageKey('gymvip_custom_reports', {
    id: 10,
    email: 'a@gym.test',
    empresaId: 'org-1',
    sedeId: 's1',
  });
  const kB1 = getScopedStorageKey('gymvip_custom_reports', {
    id: 20,
    email: 'b@gym.test',
    empresaId: 'org-1',
    sedeId: 's1',
  });
  const kA2 = getScopedStorageKey('gymvip_custom_reports', {
    id: 10,
    email: 'a@gym.test',
    empresaId: 'org-1',
    sedeId: 's2',
  });
  assert.ok(kA1 && kB1 && kA2);
  assert.notEqual(kA1, kB1);
  assert.notEqual(kA1, kA2);
  assert.notEqual(kA1, 'gymvip_custom_reports');
});

test('getScopedStorageKey prefiere id estable frente a correo electrónico', () => {
  const k1 = getScopedStorageKey('gymvip_custom_reports', {
    id: 'usr-99',
    email: 'viejo@gym.test',
    organizationId: 'org-1',
  });
  const k2 = getScopedStorageKey('gymvip_custom_reports', {
    id: 'usr-99',
    email: 'nuevo@gym.test',
    organizationId: 'org-1',
  });
  assert.equal(k1, k2);
});
