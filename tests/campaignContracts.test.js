import test from 'node:test';
import assert from 'node:assert/strict';
import { mapCampaignAudience, mapCampaignPage, mapCampaignDetail } from '../src/data/mapper/crmCampaignMapper.js';
import { createCrmCampaignUseCases } from '../src/domain/usecase/crmCampaignUseCases.js';
import { campaignCommand } from '../src/domain/model/crmCampaign.js';

const scope = { organizationId: '11111111-1111-4111-8111-111111111111', branchId: '22222222-2222-4222-8222-111111111111' };
const id = '33333333-3333-4333-8333-111111111111';
const other = '99999999-9999-4999-8999-111111111111';
const requestId = '55555555-5555-4555-8555-111111111111';
const checkedAt = '2026-12-08T17:00:00Z';
const row = () => ({ id, code: 'CAM-A1234567', title: 'Campaña de prueba', message: 'Mensaje de prueba con consentimiento.', segment: 'ALL', status: 'DRAFT', expiresOn: '2026-12-10', revision: 2, recipientCount: 0 });
const audience = count => ({ eligibleCount: count, limit: 250, exceedsLimit: count > 250, checkedAt });
const repo = overrides => ({ list: async () => null, detail: async () => null, preview: async () => null, command: async () => null, ...overrides });

for (const count of [0, 1, 250, 251]) test(`Campaign audience preserves ${count} as aggregate, including empty and saturated counts`, () => {
  const input = Object.freeze(audience(count));
  const result = mapCampaignAudience(input);
  assert.deepEqual(result, input);
  assert.notEqual(result, input);
  assert.equal(result.exceedsLimit, count === 251);
});

for (const count of [-1, 252, 0.1, '250', null, NaN, Infinity]) test(`Campaign audience rejects invalid count ${String(count)}`, () => {
  assert.throws(() => mapCampaignAudience(audience(count)), /respuesta de campañas/);
});

for (const [name, value] of [
  ['missing limit', { eligibleCount: 1, exceedsLimit: false, checkedAt }],
  ['different limit', { ...audience(1), limit: 249 }],
  ['false over-limit flag', { ...audience(251), exceedsLimit: false }],
  ['true within-limit flag', { ...audience(250), exceedsLimit: true }],
  ['invalid timestamp', { ...audience(1), checkedAt: 'unavailable' }],
]) test(`Campaign audience rejects incoherent metadata: ${name}`, () => {
  assert.throws(() => mapCampaignAudience(value), /respuesta de campañas/);
});

test('Campaign list preserves explicit read-only capability and does not mutate frozen input', () => {
  const campaign = Object.freeze(row());
  const input = Object.freeze({ items: Object.freeze([campaign]), page: 0, hasNext: false, canManage: false, today: '2026-12-08' });
  const result = mapCampaignPage(input, 0);
  assert.equal(result.canManage, false);
  assert.notEqual(result.items[0], campaign);
  assert.deepEqual(result.items[0], campaign);
  assert.throws(() => mapCampaignPage({ ...input, canManage: 'false' }, 0), /respuesta de campañas/);
  assert.throws(() => mapCampaignPage({ ...input, items: [campaign, campaign] }, 0), /respuesta de campañas/);
});

test('Campaign detail preserves read-only capability and rejects another campaign identity', () => {
  const input = { campaign: row(), canManage: false, history: [], hasMore: false };
  assert.equal(mapCampaignDetail(input, id).canManage, false);
  assert.throws(() => mapCampaignDetail(input, other), /respuesta de campañas/);
  assert.throws(() => mapCampaignDetail({ ...input, campaign: { ...row(), recipientCount: 251 } }, id), /respuesta de campañas/);
});

test('Audience preview forwards explicit context, segment, session and cancellation without writing', async () => {
  const signal = new AbortController().signal, token = 'synthetic-session', expected = audience(250);
  let writes = 0, previews = 0;
  const service = createCrmCampaignUseCases(repo({
    preview: async (...args) => { previews++; assert.deepEqual(args, [scope, 'LOYALTY', token, signal]); return expected; },
    command: async () => { writes++; },
  }));
  assert.equal(await service.preview(scope, 'LOYALTY', token, signal), expected);
  assert.equal(previews, 1);
  assert.equal(writes, 0);
});

test('Audience preview rejects invalid context or segment before consulting the remote', () => {
  let calls = 0;
  const service = createCrmCampaignUseCases(repo({ preview: () => { calls++; } }));
  assert.throws(() => service.preview(scope, 'EXTERNAL'), /audiencia/);
  assert.throws(() => service.preview({ organizationId: scope.organizationId }, 'ALL'), /empresa y sede/);
  assert.equal(calls, 0);
});

for (const [name, response] of [
  ['missing acknowledgment', null],
  ['another request', { requestId: other, campaignId: id, revision: 3 }],
  ['another campaign', { requestId, campaignId: other, revision: 3 }],
  ['old revision', { requestId, campaignId: id, revision: 2 }],
]) test(`Campaign publication remains uncertain for ${name}, without automatic replay`, async () => {
  const command = campaignCommand(scope, row(), { action: 'PUBLISH', reason: 'Publicación de prueba revisada' }, requestId, '2026-12-08');
  let calls = 0;
  const service = createCrmCampaignUseCases(repo({ command: async value => { calls++; assert.deepEqual(value, command); return response; } }));
  await assert.rejects(service.command(scope, command, 'synthetic-session'), error => error.uncertain === true);
  assert.equal(calls, 1);
});
