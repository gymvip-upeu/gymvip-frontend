import test from 'node:test';
import assert from 'node:assert/strict';
import { crmCommand, restoreCrmCommand, crmStorageKey } from '../src/domain/model/crm.js';
import { createCrmUseCases } from '../src/domain/usecase/crmUseCases.js';

const scope = { organizationId: '11111111-1111-4111-8111-111111111111', branchId: '22222222-2222-4222-8222-111111111111' };
const other = '99999999-9999-4999-8999-111111111111';
const clientId = '44444444-4444-4444-8444-111111111111';
const requestId = '55555555-5555-4555-8555-111111111111';
const account = '66666666-6666-4666-8666-111111111111';
const task = { id: '33333333-3333-4333-8333-111111111111', clientId, revision: 2, dueDate: '2026-12-10' };
const today = '2026-12-08';
const fields = action => ({ action, clientId, title: 'Seguimiento de prueba', category: 'GENERAL', dueDate: '2026-12-10', reason: 'Motivo de prueba reproducible' });
const command = action => crmCommand(scope, action === 'CREATE' ? null : task, fields(action), requestId, today);
const repository = fn => ({ list: async () => null, detail: async () => null, candidates: async () => [], command: fn });

for (const action of ['CREATE', 'EDIT', 'DONE', 'CANCEL']) {
  test(`CRM ${action} keeps one identity, revision and context through serialization`, () => {
    const input = Object.freeze(fields(action));
    const original = crmCommand(Object.freeze({ ...scope }), Object.freeze({ ...task }), input, requestId, today);
    const restored = restoreCrmCommand(JSON.parse(JSON.stringify(original)), scope);
    assert.deepEqual(restored, original);
    assert.equal(restored.payload.requestId, requestId);
    assert.equal(restored.payload.expectedRevision, action === 'CREATE' ? 0 : 2);
    assert.equal(restored.preparedOn, today);
    assert.deepEqual(restored.scope, scope);
    assert.equal(input.title, 'Seguimiento de prueba');
    if (['DONE', 'CANCEL'].includes(action)) {
      assert.equal(restored.payload.title, null);
      assert.equal(restored.payload.category, null);
      assert.equal(restored.payload.dueDate, null);
      assert.equal(restored.baseDueDate, task.dueDate);
    }
  });

  test(`CRM ${action} accepts only its coherent acknowledgment and forwards the session once`, async () => {
    const original = command(action), token = 'synthetic-session';
    const ack = { requestId, taskId: task.id, revision: action === 'CREATE' ? 0 : 3 };
    let calls = 0;
    const service = createCrmUseCases(repository(async (value, receivedToken) => {
      calls++; assert.deepEqual(value, original); assert.equal(receivedToken, token); return ack;
    }));
    assert.equal(await service.command(scope, original, token), ack);
    assert.equal(calls, 1);
  });
}

test('CRM recovery after a day change preserves the prepared date and original body', () => {
  const original = command('CREATE');
  const NativeDate = globalThis.Date;
  const tomorrow = NativeDate.parse('2026-12-09T12:00:00Z');
  globalThis.Date = class extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [tomorrow])); }
    static now() { return tomorrow; }
  };
  try {
    assert.equal(new Date().toISOString().slice(0, 10), '2026-12-09');
    const restored = restoreCrmCommand(JSON.parse(JSON.stringify(original)), scope);
    assert.equal(restored.preparedOn, '2026-12-08');
    assert.equal(restored.payload.dueDate, '2026-12-10');
    assert.equal(JSON.stringify(restored), JSON.stringify(original));
  } finally { globalThis.Date = NativeDate; }
});

for (const changed of [{ organizationId: other }, { branchId: other }]) test(`CRM rejects recovery in another ${Object.keys(changed)[0]} before any remote call`, async () => {
  let calls = 0;
  const service = createCrmUseCases(repository(async () => { calls++; }));
  await assert.rejects(service.command({ ...scope, ...changed }, command('EDIT'), 'synthetic-session'), /otro ámbito/);
  assert.equal(calls, 0);
});

const badAcknowledgments = [
  ['missing response', null],
  ['another request', { requestId: other, taskId: task.id, revision: 3 }],
  ['another task', { requestId, taskId: other, revision: 3 }],
  ['missing task', { requestId, revision: 3 }],
  ['stale revision', { requestId, taskId: task.id, revision: 2 }],
  ['skipped revision', { requestId, taskId: task.id, revision: 4 }],
  ['string revision', { requestId, taskId: task.id, revision: '3' }],
];
for (const [name, response] of badAcknowledgments) test(`CRM uncertain acknowledgment: ${name} never triggers automatic replay`, async () => {
  let calls = 0;
  const service = createCrmUseCases(repository(async () => { calls++; return response; }));
  await assert.rejects(service.command(scope, command('EDIT'), 'synthetic-session'), error => error.uncertain === true);
  assert.equal(calls, 1);
});

test('CRM network uncertainty preserves the explicit command for an identical user-triggered retry', async () => {
  const original = command('CANCEL'), seen = [];
  const networkError = Object.assign(new Error('Synthetic lost acknowledgment'), { uncertain: true });
  const service = createCrmUseCases(repository(async value => {
    seen.push(JSON.stringify(value));
    if (seen.length === 1) throw networkError;
    return { requestId, taskId: task.id, revision: 3 };
  }));
  await assert.rejects(service.command(scope, original, 'synthetic-session'), error => error === networkError);
  assert.equal(seen.length, 1);
  await service.command(scope, restoreCrmCommand(JSON.parse(JSON.stringify(original)), scope), 'synthetic-session');
  assert.deepEqual(seen, [JSON.stringify(original), JSON.stringify(original)]);
});

for (const [name, mutate] of [
  ['unsupported action', value => { value.payload.action = 'DELETE'; }],
  ['negative revision', value => { value.payload.expectedRevision = -1; }],
  ['missing reason', value => { value.payload.reason = ''; }],
  ['missing prepared date', value => { delete value.preparedOn; }],
  ['unexpected field', value => { value.unexpected = true; }],
]) test(`CRM corrupt pending command is rejected before dispatch: ${name}`, async () => {
  const value = structuredClone(command('CANCEL')); mutate(value);
  let calls = 0;
  const service = createCrmUseCases(repository(async () => { calls++; }));
  await assert.rejects(service.command(scope, value, 'synthetic-session'));
  assert.equal(calls, 0);
});

test('CRM pending storage is separated by account, company, branch and API origin', () => {
  const key = crmStorageKey(account, scope, 'https://one.example.test');
  assert.match(key, /^gymvip_crm:/);
  for (const [actor, selected, api] of [
    [other, scope, 'https://one.example.test'],
    [account, { ...scope, organizationId: other }, 'https://one.example.test'],
    [account, { ...scope, branchId: other }, 'https://one.example.test'],
    [account, scope, 'https://two.example.test'],
  ]) assert.notEqual(crmStorageKey(actor, selected, api), key);
  assert.equal(crmStorageKey(account, scope, 'https://one.example.test/'), key);
  assert.notEqual(crmStorageKey(account, scope, ''), key);
});
