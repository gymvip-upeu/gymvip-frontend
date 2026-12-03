import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('operaciones extraídas: datos y ámbito permanecen explícitos y errores no son respuestas HTTP', async () => {
  const file = new URL('../src/data/remote/operationalApi.js', import.meta.url);
  assert.ok(fs.existsSync(file), 'Falta el adaptador de operaciones embebidas');
  const api = await import(file);
  const previous = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => { calls.push({ url, options }); return { ok: true, status: 200, json: async () => [{ id: 'branch-a' }] }; };
  try {
    const signal = new AbortController().signal;
    const rows = await api.listEnterpriseBranches('test-token', { organizationId: 'company-a', signal });
    assert.deepEqual(rows, [{ id: 'branch-a' }]);
    assert.equal(calls[0].options.signal, signal);
    assert.equal(new URL(calls[0].url, 'https://example.test').searchParams.get('organizationId'), 'company-a');
    await api.requestCredentialRecovery({ kind: 'member', id: 'member-a', organizationId: 'company-a', branchId: 'branch-a' }, { password: 'test-only', reason: 'authorized test' }, 'test-token', signal);
    assert.equal(new URL(calls[1].url, 'https://example.test').pathname, '/api/v1/security/members/member-a/recovery');
    assert.equal(new URL(calls[1].url, 'https://example.test').searchParams.get('branchId'), 'branch-a');
    globalThis.fetch = async () => ({ ok: false, status: 403, json: async () => ({ message: 'scope denied' }) });
    await assert.rejects(api.getSystemHealth('test-token'), error => error.message === 'scope denied' && error.status === 403);
  } finally { globalThis.fetch = previous; }
});

test('casos de uso de sedes: validación antes del puerto y sin acceso genérico a rutas', async () => {
  const file = new URL('../src/domain/usecase/operationalUseCases.js', import.meta.url);
  assert.ok(fs.existsSync(file), 'Falta el caso de uso operacional');
  const { createOperationalUseCases } = await import(file);
  const { OPERATIONAL_OPERATIONS } = await import('../src/domain/repository/operationalRepository.js');
  let calls = 0;
  const repository = Object.fromEntries(OPERATIONAL_OPERATIONS.map(name => [name, async () => { calls++; return []; }]));
  const operations = createOperationalUseCases(repository);
  await assert.rejects(operations.createEnterpriseBranch({ name: '' }, 'test-token', 'company-a'), /campos obligatorios/);
  await assert.rejects(operations.updateEnterpriseBranch({ id: 'a' }, 'delete-all', 'test-token', 'company-a'), /Acción/);
  await assert.rejects(operations.readWorkspaceSection('/api/private', {}, 'test-token'), /sección/);
  assert.equal(calls, 0);
  const data = { code: 'central', name: ' Central ', city: 'Lima', district: 'Lima', address: 'Test address', capacity: 150 };
  await operations.createEnterpriseBranch(data, 'test-token', 'company-a');
  assert.equal(calls, 1);
});

test('lecturas extraídas rechazan JSON inválido en lugar de confirmar un listado nulo', async () => {
  const api = await import('../src/data/remote/operationalApi.js');
  const previous = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('invalid JSON'); } });
  try {
    await assert.rejects(api.listAnnouncementDrafts('token'), /incompleta|consultar|aviso/);
    await assert.rejects(api.listReminderCommunications('token'), /incompleta|recordatorios/);
  } finally { globalThis.fetch = previous; }
});
