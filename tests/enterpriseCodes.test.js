import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnterpriseBranch } from '../src/data/remote/operationalApi.js';
import { createAssetApi } from '../src/data/remote/enterpriseOpsApi.js';
import { createOperationalUseCases } from '../src/domain/usecase/operationalUseCases.js';
import { OPERATIONAL_OPERATIONS } from '../src/domain/repository/operationalRepository.js';

test('alta de sede sin código recibe y conserva el código persistido', async () => {
  const payload = { name:'Sede QA', city:'Lima', district:'Lima', address:'Dirección QA' };
  const port = Object.fromEntries(OPERATIONAL_OPERATIONS.map(name=>[name,async()=>{}]));
  const cases = createOperationalUseCases({ ...port, createEnterpriseBranch });
  const fetchBefore = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(new URL(url, 'https://example.test').searchParams.get('organizationId'), 'empresa-a');
    assert.deepEqual(JSON.parse(options.body), payload);
    return { ok:true, status:201, json:async()=>({ id:'sede-a', code:'sede-generada' }) };
  };
  try {
    assert.deepEqual(await cases.createEnterpriseBranch(payload, 'sesion-a', 'empresa-a'),
      { id:'sede-a', code:'sede-generada' });
  } finally { globalThis.fetch = fetchBefore; }
});

test('alta de activo usa el código de la respuesta y detecta respuesta incompleta', async () => {
  const fetchBefore = globalThis.fetch;
  let response = { id:'equipo-a', assetCode:'ACT-GENERADO' };
  globalThis.fetch = async (url, options) => {
    assert.equal(new URL(url, 'https://example.test').pathname, '/api/v1/enterprise/ops/assets');
    assert.deepEqual(JSON.parse(options.body), { branchId:'sede-a', name:'Equipo QA' });
    return { ok:true, status:201, json:async()=>response };
  };
  try {
    const payload = { branchId:'sede-a', name:'Equipo QA' };
    assert.deepEqual(await createAssetApi(payload,'sesion-a'), response);
    response = { id:'equipo-a' };
    await assert.rejects(createAssetApi(payload,'sesion-a'), /confirmar/);
  } finally { globalThis.fetch = fetchBefore; }
});
