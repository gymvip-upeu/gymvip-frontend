import test from 'node:test';
import assert from 'node:assert/strict';
import { setOperationalRequestScope, scopeOperationalRequest, assertOperationalRequestCurrent } from '../src/data/session/operationalRequestScope.js';

test('peticiones legacy GET y POST llevan contexto seleccionado y conservan filtros', () => {
  const clear = setOperationalRequestScope('sesion-a', { organizationId: 'empresa-a', branchId: 'sede-a' });
  try {
    const get = scopeOperationalRequest('/api/v1/clients?query=Ana&page=2', 'sesion-a');
    const params = new URL(get.endpoint, 'https://example.test').searchParams;
    assert.equal(params.get('organizationId'), 'empresa-a'); assert.equal(params.get('branchId'), 'sede-a');
    assert.equal(params.get('query'), 'Ana'); assert.equal(params.get('page'), '2');
    assert.match(scopeOperationalRequest('/api/v1/facilities', 'sesion-a').endpoint, /organizationId=empresa-a/);
    assert.match(scopeOperationalRequest('/api/v1/catalog/supplements?branchId=otra', 'sesion-a').endpoint, /branchId=sede-a/);
    assert.match(scopeOperationalRequest('/api/v1/communications?status=FALLIDO', 'sesion-a').endpoint, /organizationId=empresa-a/);
    assert.match(scopeOperationalRequest('/api/v1/reminders/communications', 'sesion-a').endpoint, /branchId=sede-a/);
    assert.equal(params.getAll('organizationId').length, 1);
  } finally { clear(); }
});

test('contexto nunca se aplica a rutas públicas, de plataforma, identidad o autoservicio', () => {
  const clear = setOperationalRequestScope('sesion-a', { organizationId: 'empresa-a', branchId: 'sede-a' });
  try {
    for (const endpoint of ['/api/v1/auth/me','/api/v1/public/branches','/api/v1/platform/organizations','/api/v1/member-app/me','/api/v1/support/tickets','/api/v1/accounts/me','/api/v1/notices','/api/v1/preferences','https://example.test/api/v1/clients','/api/v1/clients-unrelated']) {
      assert.equal(scopeOperationalRequest(endpoint, 'sesion-a').endpoint, endpoint);
    }
  } finally { clear(); }
});

test('tarifario operativo usa la empresa vigente y descarta una respuesta de la anterior', () => {
  const token = 'sesion-operativa';
  const clearA = setOperationalRequestScope(token, { organizationId:'empresa-a', branchId:'sede-a' });
  const first = scopeOperationalRequest('/api/v1/plans?status=ACTIVO', token);
  assert.equal(first.endpoint, '/api/v1/plans?status=ACTIVO&organizationId=empresa-a');
  const clearB = setOperationalRequestScope(token, { organizationId:'empresa-b', branchId:'sede-b' });
  try {
    assert.throws(() => assertOperationalRequestCurrent(first), { name:'AbortError' });
    assert.equal(scopeOperationalRequest('/api/v1/plans?organizationId=empresa-a&branchId=sede-a', token).endpoint,
      '/api/v1/plans?organizationId=empresa-b');
    assert.equal(scopeOperationalRequest('/api/v1/platform/plans', token).endpoint, '/api/v1/platform/plans');
  } finally {
    clearA();
    clearB();
  }
});

test('respuesta tardía, token anterior y limpieza vieja no contaminan la nueva empresa', () => {
  const clearA = setOperationalRequestScope('sesion-a', { organizationId: 'empresa-a', branchId: 'sede-a' });
  const requestA = scopeOperationalRequest('/api/v1/clients', 'sesion-a');
  const clearB = setOperationalRequestScope('sesion-b', { organizationId: 'empresa-b' });
  clearA();
  try {
    assert.throws(() => assertOperationalRequestCurrent(requestA), { name: 'AbortError' });
    assert.throws(() => scopeOperationalRequest('/api/v1/clients', 'sesion-a'), { name: 'AbortError' });
    const requestB = scopeOperationalRequest('/api/v1/reports?branchId=sede-a', 'sesion-b');
    const params = new URL(requestB.endpoint, 'https://example.test').searchParams;
    assert.equal(params.get('organizationId'), 'empresa-b'); assert.equal(params.has('branchId'), false);
    assert.doesNotThrow(() => assertOperationalRequestCurrent(requestB));
  } finally { clearB(); }
});

test('ficha, invitaciones, apoderados y consulta documentaria llevan el ámbito vigente', () => {
  const clear = setOperationalRequestScope('sesion-root', { organizationId: 'empresa-a', branchId: 'sede-a' });
  try {
    for (const endpoint of ['/api/v1/members','/api/v1/members/overview?ids=uno,dos','/api/v1/members/access-invitations/uno/resend','/api/v1/clients/uno/guardians','/api/v1/identity/dni/lookup?dni=00000000']) {
      const request = scopeOperationalRequest(endpoint, 'sesion-root');
      const query = new URL(request.endpoint, 'https://example.test').searchParams;
      assert.equal(query.get('organizationId'), 'empresa-a', endpoint);
      assert.equal(query.get('branchId'), 'sede-a', endpoint);
    }
    assert.equal(scopeOperationalRequest('/api/v1/member-app/me','sesion-root').endpoint,'/api/v1/member-app/me');
  } finally { clear(); }
});
