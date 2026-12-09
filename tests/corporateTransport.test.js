import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SourceTextModule, SyntheticModule } from 'node:vm';

async function withTransport(transport) {
  const module = new SourceTextModule(await readFile(new URL('../src/data/remote/membershipAccessApi.js', import.meta.url), 'utf8'));
  await module.link(() => new SyntheticModule(['httpClient'], function () { this.setExport('httpClient', transport); }));
  await module.evaluate();
  return module.namespace;
}
test('corporate transport preserves scope, revision, request identity, token and abort signal', async () => {
  const calls = [], result = { accepted: true }, scope = { organizationId: 'company', branchId: 'branch' };
  const api = await withTransport(async (...args) => { calls.push(args); return { ok: true, json: async () => result }; });
  const signal = new AbortController().signal;
  const payload = { requestId: 'same-attempt', sponsorRuc: '20138122256', sponsorName: 'Synthetic' };
  await api.readCorporate('payer', 'period', scope, 'token', signal);
  await api.createCorporate('payer', 'period', scope, payload, 'token', signal);
  await api.createCorporate('payer', 'period', scope, payload, 'token', signal);
  await api.nominateCorporate('payer', 'period', scope, { beneficiaryClientId: 'nominee', expectedRevision: 2, consentConfirmed: true }, 'token', signal);
  await api.revokeCorporate('payer', 'period', scope, 'nominee', { expectedRevision: 3 }, 'token', signal);
  assert.deepEqual(calls[1], calls[2]);
  for (const [path, options, token] of calls) {
    assert.equal(token, 'token'); assert.equal(options.signal, signal);
    assert.match(path, /^\/api\/v1\/memberships\/clients\/payer\/access\/periods\/period\/corporate/);
    const params = new URL(path, 'https://example.test').searchParams;
    assert.equal(params.get('organizationId'), 'company'); assert.equal(params.get('branchId'), 'branch');
  }
  assert.equal(calls[0][1].method, 'GET');
  assert.deepEqual(JSON.parse(calls[1][1].body), payload);
  assert.equal(JSON.parse(calls[3][1].body).expectedRevision, 2);
  assert.match(calls[4][0], /\/beneficiaries\/nominee\/revoke\?/);
});
test('corporate POST ambiguity and HTTP rejection remain distinguishable without automatic retries', async () => {
  let calls = 0;
  const api = await withTransport(async () => { calls++; return { ok: true, json: async () => { throw new SyntaxError('truncated'); } }; });
  await assert.rejects(api.createCorporate('payer', 'period', {}, {}, 'token'), error => error.uncertain === true && error.status === undefined);
  assert.equal(calls, 1);
  for (const status of [400, 401, 403, 409, 500]) {
    const failed = await withTransport(async () => ({ ok: false, status }));
    await assert.rejects(failed.nominateCorporate('payer', 'period', {}, {}, 'token'), error => error.status === status && error.uncertain === (status >= 500));
  }
  const aborted = await withTransport(async () => { throw Object.assign(new Error('cancelled'), { name: 'AbortError' }); });
  await assert.rejects(aborted.readCorporate('payer', 'period', {}, 'token'), error => error.name === 'AbortError' && error.uncertain === undefined);
});
