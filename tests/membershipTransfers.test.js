import test from 'node:test';
import assert from 'node:assert/strict';
import { createApplication } from '../src/di/createApplication.js';

test('traslados conservan empresa y sede y rechazan decisiones incompletas antes de HTTP', async () => {
  const previousFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return Response.json(options.method === 'POST' ? { id: 'transfer/a', status: 'APROBADA' } : []);
  };
  try {
    const actions = createApplication().operational;
    await actions.listMembershipTransfers({ organizationId: 'org', branchId: 'site' }, 'token');
    assert.match(calls[0].url, /membership-transfers\?organizationId=org&branchId=site$/);
    assert.throws(() => actions.decideMembershipTransfer('transfer/a', { status: 'APROBADA', reason: '' }, {}, 'token'));
    assert.equal(calls.length, 1);
    await actions.decideMembershipTransfer('transfer/a', { status: 'APROBADA', reason: '  Solicitud revisada  ' }, { organizationId: 'org', branchId: 'site' }, 'token');
    assert.match(calls[1].url, /membership-transfers\/transfer%2Fa\/decision\?organizationId=org&branchId=site$/);
    assert.deepEqual(JSON.parse(calls[1].options.body), { status: 'APROBADA', reason: 'Solicitud revisada' });
  } finally { globalThis.fetch = previousFetch; }
});

test('una respuesta de otra solicitud o decisión no confirma el traslado', async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ id: 'other', status: 'APROBADA' });
  try {
    await assert.rejects(createApplication().operational.decideMembershipTransfer('expected', { status: 'APROBADA', reason: 'Revisión' }, {}, 'token'), /confirmar el resultado/);
  } finally { globalThis.fetch = previousFetch; }
});

test('la política exige motivo y revisión y no anuncia éxito ante una revisión igual', async () => {
  const previousFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return Response.json({ allowed: true, revision: 0 });
  };
  try {
    const actions = createApplication().operational;
    assert.throws(() => actions.updatePlanTransferPolicy('plan', { allowed: true, expectedRevision: -1, reason: 'Revisión' }, 'org', 'token'));
    assert.equal(calls.length, 0);
    await assert.rejects(actions.updatePlanTransferPolicy('plan/a', { allowed: true, expectedRevision: 0, reason: 'Revisión' }, 'org', 'token'), /No se confirmó/);
    assert.match(calls[0].url, /plans\/plan%2Fa\/transfer-policy\?organizationId=org$/);
    assert.equal(calls[0].options.method, 'PATCH');
  } finally { globalThis.fetch = previousFetch; }
});

test('la política no confirma respuestas sin revisión entera o de otro tipo', async () => {
  const previousFetch = globalThis.fetch;
  try {
    for (const revision of [undefined, '1', null, 1.5]) {
      globalThis.fetch = async () => Response.json({ allowed:true, revision });
      await assert.rejects(createApplication().operational.updatePlanTransferPolicy('plan', { allowed:true, expectedRevision:0, reason:'Revisión' }, 'org', 'token'), /No se confirmó/);
    }
  } finally { globalThis.fetch = previousFetch; }
});
