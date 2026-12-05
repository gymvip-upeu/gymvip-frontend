import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPermission, resolveEffectivePermissions } from '../src/domain/policy/permissionsService.js';
import { readBrowserConsent, saveBrowserConsent, CONSENT_KEY } from '../src/data/browser/browserConsent.js';
import { resolveViewFromPath } from '../src/app/routes/routeConfig.js';

test('diagnóstico es exclusivo SUPER_ADMIN incluso ante permisos antiguos recibidos', () => {
  for (const role of ['ADMIN','ADMIN_EMPRESA','GERENTE','GERENTE_GENERAL','SOPORTE_PLATAFORMA','RECEPCION','CLIENTE']) {
    const account = { roles: [role], permissions: ['integrations.read','integrations.test','preferences.manage'] };
    assert.equal(hasPermission(account, 'integrations.read'), false, role);
    assert.deepEqual(resolveEffectivePermissions(account), ['preferences.manage']);
    assert.equal(hasPermission({ roles: [role] }, 'integrations.read'), false);
  }
  assert.equal(hasPermission({ roles: ['SUPER_ADMIN'] }, 'integrations.read'), true);
  assert.equal(hasPermission({ roles: ['ROLE_SUPER_ADMIN'] }, 'integrations.test'), true);
});

test('consentimiento conserva versión y rechazo, y un registro desconocido requiere nueva elección', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key,value) => data.set(key,value) };
  assert.equal(readBrowserConsent(storage), null);
  saveBrowserConsent(true, storage);
  assert.equal(readBrowserConsent(storage).telemetry, true);
  saveBrowserConsent(false, storage);
  assert.equal(readBrowserConsent(storage).telemetry, false);
  data.set(CONSENT_KEY, JSON.stringify({ version: 'old', telemetry: true }));
  assert.equal(readBrowserConsent(storage), null);
});

test('condiciones comerciales tienen una ruta navegable', () => {
  assert.equal(resolveViewFromPath('/condiciones-comerciales'), 'commercialChanges');
});


test('soporte tiene una ruta independiente del diagnóstico', () => {
  assert.equal(resolveViewFromPath('/soporte'), 'support');
});
