import test from 'node:test';
import assert from 'node:assert/strict';
import { filterOperationalBranches, initialOperationalBranch, isCorporateOperator } from '../src/domain/policy/enterpriseScope.js';
import { createStaffUseCases } from '../src/domain/usecase/staffUseCases.js';
import { createStaffRepository } from '../src/data/repository/staffRepository.js';
import * as staffRemote from '../src/data/remote/staffApi.js';
const { createStaffAccount, fetchStaffAccounts } = createStaffUseCases(createStaffRepository(staffRemote));
import { getStaffAuditHistoryApi } from '../src/data/remote/staffApi.js';
import { listSuppliersApi, createSupplierApi, listCashRegistersApi, openCashRegisterApi } from '../src/data/remote/enterpriseOpsApi.js';

const branches = [
  { id: 'a', organizationId: 'org-a', status: 'ACTIVO', name: 'Primera' },
  { id: 'b', organizationId: 'org-a', status: 'ACTIVO', name: 'Segunda' },
  { id: 'c', organizationId: 'org-b', status: 'ACTIVO', name: 'Ajena' },
  { id: 'd', organizationId: 'org-a', status: 'INACTIVO', name: 'Archivada' },
];
test('contexto operativo sólo ofrece sedes activas de la empresa y restringe personal de sede', () => {
  assert.deepEqual(filterOperationalBranches(branches, 'org-a', true, '').map(b => b.id), ['a', 'b']);
  assert.deepEqual(filterOperationalBranches(branches, 'org-a', false, 'b').map(b => b.id), ['b']);
  assert.deepEqual(filterOperationalBranches(branches, 'org-a', false, ''), []);
  assert.equal(isCorporateOperator({ roles: ['CONTADOR'] }), true);
  assert.equal(isCorporateOperator({ roles: ['RECEPCION'] }), false);
});
test('varias sedes no se seleccionan por suposición y una sede previa ajena se descarta', () => {
  const own = branches.slice(0, 2);
  assert.equal(initialOperationalBranch(own, ''), '');
  assert.equal(initialOperationalBranch(own, 'c'), '');
  assert.equal(initialOperationalBranch(own, 'b'), 'b');
  assert.equal(initialOperationalBranch(own.slice(0, 1), ''), 'a');
});
test('proveedores llevan empresa y caja utiliza la sede seleccionada', async () => {
  const previous = globalThis.fetch; const calls = [];
  globalThis.fetch = async (url, options) => { calls.push({ url, options }); return { ok: true, status: 200, json: async () => [] }; };
  try {
    await listSuppliersApi('token', 'org-a');
    assert.equal(new URL(calls.at(-1).url, 'http://localhost').searchParams.get('organizationId'), 'org-a');
    await createSupplierApi({ businessName: 'Proveedor' }, 'token', 'org-a');
    assert.equal(new URL(calls.at(-1).url, 'http://localhost').searchParams.get('organizationId'), 'org-a');
    await listCashRegistersApi('token', 'b');
    assert.equal(new URL(calls.at(-1).url, 'http://localhost').searchParams.get('branchId'), 'b');
    await openCashRegisterApi({ branchId: 'b', openingAmountPen: 10 }, 'token');
    assert.equal(JSON.parse(calls.at(-1).options.body).branchId, 'b');
  } finally { globalThis.fetch = previous; }
});

test('plantilla, auditoría y alta conservan empresa y sede sin reutilizar el contexto del operador', async () => {
  const previous = globalThis.fetch; const calls = [];
  globalThis.fetch = async (url, options) => { calls.push({ url, options }); return { ok: true, status: 200, json: async () => [] }; };
  const scope = { organizationId: 'org-b', branchId: 'branch-b' };
  try {
    await fetchStaffAccounts('token', scope);
    assert.equal(new URL(calls.at(-1).url, 'http://localhost').searchParams.get('organizationId'), 'org-b');
    assert.equal(new URL(calls.at(-1).url, 'http://localhost').searchParams.get('branchId'), 'branch-b');
    await getStaffAuditHistoryApi('token', null, scope);
    assert.equal(new URL(calls.at(-1).url, 'http://localhost').pathname, '/api/v1/accounts/audit');
    assert.equal(new URL(calls.at(-1).url, 'http://localhost').searchParams.get('organizationId'), 'org-b');
    await createStaffAccount({ email: ' qa@example.test ', password: 'Fixture123!', role: 'RECEPCION', ...scope }, 'token');
    assert.equal(JSON.parse(calls.at(-1).options.body).organizationId, 'org-b');
    assert.equal(JSON.parse(calls.at(-1).options.body).branchId, 'branch-b');
  } finally { globalThis.fetch = previous; }
});


test('lectura y guardado de ficha comercial apuntan a la misma empresa explícita', async () => {
  const { getCommercialProfileApi, saveCommercialProfileApi } = await import('../src/data/remote/saasPlatformApi.js');
  const previous = globalThis.fetch; const calls = [];
  globalThis.fetch = async (url, options) => { calls.push({ url, options }); return { ok: true, status: 200, json: async () => ({ organizationId: 'org-b' }) }; };
  try {
    await getCommercialProfileApi('token', 'org-b');
    assert.equal(new URL(calls.at(-1).url, 'http://localhost').searchParams.get('organizationId'), 'org-b');
    await saveCommercialProfileApi('token', { organizationId: 'org-b', headline: 'Segunda empresa' }, 'org-b');
    assert.equal(new URL(calls.at(-1).url, 'http://localhost').searchParams.get('organizationId'), 'org-b');
    assert.equal(JSON.parse(calls.at(-1).options.body).organizationId, 'org-b');
  } finally { globalThis.fetch = previous; }
});
