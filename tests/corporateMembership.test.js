import test from 'node:test';
import assert from 'node:assert/strict';
import { planAccessTermsPayload, readPlanAccessTerms, planAccessDescription } from '../src/domain/model/planAccessTerms.js';

test('corporate plan counts nominated places without including the payer automatically', () => {
  assert.deepEqual(planAccessTermsPayload({ mode: 'CORPORATE', maxMembers: '200', includedSessions: null }),
    { mode: 'CORPORATE', maxMembers: 200, includedSessions: null });
  assert.equal(readPlanAccessTerms({ mode: 'CORPORATE', maxMembers: 1, includedSessions: null }).maxMembers, 1);
  assert.match(planAccessDescription({ mode: 'CORPORATE', maxMembers: 20, includedSessions: null }), /nominad/);
});
test('corporate quotas stay integer and do not relax family or individual constraints', () => {
  for (const maxMembers of ['0', '201', '1.5', '1e2', '-1']) assert.throws(() => planAccessTermsPayload({ mode: 'CORPORATE', maxMembers, includedSessions: null }));
  assert.throws(() => planAccessTermsPayload({ mode: 'CORPORATE', maxMembers: 10, includedSessions: 1 }));
  assert.throws(() => planAccessTermsPayload({ mode: 'FAMILY', maxMembers: 21, includedSessions: null }));
  assert.throws(() => planAccessTermsPayload({ mode: 'INDIVIDUAL', maxMembers: 2, includedSessions: null }));
});
