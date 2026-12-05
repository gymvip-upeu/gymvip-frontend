import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const analyzerPath = path.join(root, 'scripts/architecture-boundaries.mjs');

test('Clean Architecture: capas y analizador son parte del producto completo', async () => {
  for (const layer of ['app', 'domain', 'data', 'presentation', 'di', 'shared']) {
    assert.ok(fs.existsSync(path.join(root, 'src', layer)), `Falta la capa ${layer}`);
  }
  assert.ok(fs.existsSync(analyzerPath), 'Falta el analizador de dependencias');
  const { analyzeArchitecture } = await import(pathToFileURL(analyzerPath).href);
  const report = analyzeArchitecture(path.join(root, 'src'));
  assert.ok(report.files > 200, 'No analizar solamente un módulo de ejemplo');
  assert.deepEqual(report.violations, []);
  assert.deepEqual(report.unresolved, []);
});

test('Clean Architecture: detecta import, reexport, lazy import y alias prohibidos', async () => {
  assert.ok(fs.existsSync(analyzerPath), 'Falta el analizador de dependencias');
  const { inspectDependencies } = await import(pathToFileURL(analyzerPath).href);
  const files = new Map([
    ['presentation/Page.jsx', `import x from '../data/remote/api.js'; export { y } from '@/di/container.js'; const z = import('../data/remote/api.js'); export default () => <div>{x}{z}</div>;`],
    ['data/remote/api.js', 'export default 1;'],
    ['di/container.js', 'export const y = 1;'],
    ['domain/usecase/Bad.js', `import React from 'react'; export const x = () => globalThis.localStorage.getItem('bad');`],
  ]);
  const report = inspectDependencies(files);
  assert.equal(report.violations.filter(v => v.file === 'presentation/Page.jsx').length, 3);
  assert.ok(report.violations.some(v => v.rule === 'domain-platform'));
  assert.ok(report.violations.some(v => v.rule === 'domain-package'));
});

test('Clean Architecture: casos de uso de personal validan antes del repositorio', async () => {
  const entry = path.join(root, 'src/domain/usecase/staffUseCases.js');
  assert.ok(fs.existsSync(entry), 'Falta el caso de uso de personal');
  const { createStaffUseCases } = await import(pathToFileURL(entry).href);
  const calls = [];
  const contract = await import('../src/domain/repository/staffRepository.js');
  const fake = Object.fromEntries(contract.STAFF_OPERATIONS.map(name => [name, (...args) => { calls.push([name, args]); return Promise.resolve({ id: 'saved' }); }]));
  const useCases = createStaffUseCases(fake);
  await assert.rejects(useCases.createStaffAccount({ email: '', password: '', role: '' }, 'token'), /.+/);
  assert.equal(calls.length, 0);
  const account = { email: ' reception@example.test ', password: 'TestOnly_Strong123!', role: 'RECEPCION', organizationId: 'company-a', branchId: 'branch-a', firstName: ' Test ', lastName: ' Account ', phone: '' };
  await useCases.createStaffAccount(account, 'token');
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'createAccountApi');
  assert.equal(calls[0][1][0].organizationId, 'company-a');
  assert.equal(calls[0][1][0].branchId, 'branch-a');
  assert.equal(calls[0][1][0].email, 'reception@example.test');
});

test('Clean Architecture: contrato incompleto falla antes de usarlo y no hay retry implícito', async () => {
  const entry = path.join(root, 'src/domain/usecase/catalogUseCases.js');
  assert.ok(fs.existsSync(entry), 'Falta el caso de uso de catálogo');
  const { createCatalogUseCases } = await import(pathToFileURL(entry).href);
  assert.throws(() => createCatalogUseCases({}), /repositorio|repository/i);
  const { CATALOG_OPERATIONS } = await import('../src/domain/repository/catalogRepository.js');
  const uncertain = new Error('uncertain');
  let calls = 0;
  const fake = Object.fromEntries(CATALOG_OPERATIONS.map(name => [name, async () => { calls++; throw uncertain; }]));
  const product = { name: 'Whey', brand: 'Test', category: 'PROTEINA', presentation: 'Pote', netContent: '900 g', description: 'Test', pricePen: '150.00' };
  await assert.rejects(createCatalogUseCases(fake).saveSupplement(null, product, [{}], 'token', 'b'), error => error === uncertain);
  assert.equal(calls, 1);
});

test('catálogo: el caso de uso rechaza precios e imágenes inválidos antes de escribir', async () => {
  const { createCatalogUseCases } = await import('../src/domain/usecase/catalogUseCases.js');
  const { CATALOG_OPERATIONS } = await import('../src/domain/repository/catalogRepository.js');
  const calls = [];
  const repository = Object.fromEntries(CATALOG_OPERATIONS.map(name => [name, async (...args) => { calls.push({ name, args }); return { id: 'saved' }; }]));
  const catalog = createCatalogUseCases(repository);
  const product = { name: 'Whey', brand: 'Test', category: 'PROTEINA', presentation: 'Pote', netContent: '900 g', description: 'Test', pricePen: '150.00' };
  await assert.rejects(catalog.saveSupplement(null, { ...product, pricePen: '-1' }, [{}], 'token', 'branch-b'), error => Boolean(error.fields?.pricePen));
  await assert.rejects(catalog.saveSupplement(null, product, [], 'token', 'branch-b'), error => Boolean(error.fields?.images));
  assert.equal(calls.length, 0);
  await catalog.saveSupplement(null, product, [{}], 'token', 'branch-b');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].args[4], 'branch-b');
  assert.equal(calls[0].args[1], product);
});

test('perfil comercial: el dominio rechaza una ficha inválida antes de guardar', async () => {
  const { createSaasPlatformUseCases } = await import('../src/domain/usecase/saasPlatformUseCases.js');
  const { SAAS_PLATFORM_OPERATIONS } = await import('../src/domain/repository/saasPlatformRepository.js');
  let writes = 0;
  const fake = Object.fromEntries(SAAS_PLATFORM_OPERATIONS.map(name => [name, async () => { writes++; }]));
  await assert.rejects(createSaasPlatformUseCases(fake).saveCommercialProfileApi('token', { headline: '' }, 'company-a'), /titular comercial/);
  assert.equal(writes, 0);
});

test('sesión: el adaptador encapsula escritura, legado y actividad por token', async () => {
  const entry = new URL('../src/data/session/sessionPersistence.js', import.meta.url);
  assert.ok(fs.existsSync(entry), 'Falta encapsular la persistencia de sesión');
  const { createSessionPersistence } = await import(entry);
  const localValues = new Map(), tabValues = new Map();
  const storage = map => ({ getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key) });
  const session = createSessionPersistence(() => storage(localValues), () => storage(tabValues));
  const original = { token: 'token-a', user: { id: 'user-a' }, lastActivity: 10000 };
  session.saveCurrentSession(original);
  assert.deepEqual(session.readCurrentSession(), original);
  session.recordSessionActivity('stale-token', 20000, 5000);
  assert.equal(session.readCurrentSession().lastActivity, 10000);
  session.recordSessionActivity('token-a', 20000, 5000);
  assert.equal(session.readCurrentSession().lastActivity, 20000);
  localValues.set('gymvip_token', 'legacy'); tabValues.set('gymvip_locked', 'true');
  assert.equal(session.takeLegacySessionToken(), 'legacy');
  assert.equal(localValues.has('gymvip_token'), false);
  assert.equal(tabValues.has('gymvip_locked'), false);
  session.clearCurrentSession();
  assert.equal(session.readCurrentSession(), null);
});
