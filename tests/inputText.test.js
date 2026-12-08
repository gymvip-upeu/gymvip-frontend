import test from 'node:test';
import assert from 'node:assert/strict';
import { hasControlCharacters } from '../src/domain/model/inputText.js';
import { cashCommand } from '../src/domain/model/cashRegister.js';
import { campaignCommand } from '../src/domain/model/crmCampaign.js';
import { benefitCommand } from '../src/domain/model/loyaltyBenefits.js';
import { scheduleCommand } from '../src/domain/model/scheduleChanges.js';
import { report } from '../src/data/remote/operationsAnalyticsApi.js';

const id = '00000000-0000-0000-0000-000000000001';
const scope = { organizationId: id, branchId: id };
const c0 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
  16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31];
const c1 = [128, 129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 141, 142, 143,
  144, 145, 146, 147, 148, 149, 150, 151, 152, 153, 154, 155, 156, 157, 158, 159];

test('text controls: C0 and DEL are rejected without rejecting C1 or Unicode text', () => {
  for (const code of [...c0, 127]) assert.equal(hasControlCharacters(`a${String.fromCodePoint(code)}b`), true, `U+${code.toString(16)}`);
  for (const code of c1) assert.equal(hasControlCharacters(`a${String.fromCodePoint(code)}b`), false, `U+${code.toString(16)}`);
  for (const text of ['', 'Español, Perú 🏋️', ' ~', '\u00a0', '\u2028\u2029']) assert.equal(hasControlCharacters(text), false);
});

test('text controls: the C1 option also rejects both C1 range boundaries', () => {
  for (const code of [...c0, 127, ...c1]) assert.equal(hasControlCharacters(String.fromCodePoint(code), { includeC1: true }), true, `U+${code.toString(16)}`);
  assert.equal(hasControlCharacters('\u00a0🧘', { includeC1: true }), false);
});

test('text controls: multiline permits only CR and LF among controls', () => {
  for (const includeC1 of [false, true]) {
    const options = { includeC1, allowLineBreaks: true };
    assert.equal(hasControlCharacters('Primera\r\nSegunda\nTercera\rCuarta', options), false);
    for (const code of [0, 8, 9, 11, 12, 14, 31, 127]) assert.equal(hasControlCharacters(`a${String.fromCodePoint(code)}b`, options), true);
    assert.equal(hasControlCharacters('\u0080\u009f', options), includeC1);
  }
});

test('cash notes preserve trimming and accept C1 while rejecting embedded controls', () => {
  const command = notes => cashCommand('open', scope, { openingPen: '0', notes }, id);
  assert.equal(command('  caja\u0080  ').payload.notes, 'caja\u0080');
  for (const character of ['\u0000', '\t', '\n', '\r', '\u007f']) assert.throws(() => command(`caja${character}nota`));
  assert.equal(command('x'.repeat(400)).payload.notes.length, 400);
  assert.throws(() => command('x'.repeat(401)));
});

test('campaigns and benefits preserve multiline text and reject TAB and C1', () => {
  const base = { action: 'CREATE', title: 'Título válido', reason: 'Motivo válido', expiresOn: '2026-12-20' };
  const campaign = message => campaignCommand(scope, null, { ...base, segment: 'ALL', message }, id, '2026-12-08');
  const benefit = terms => benefitCommand(scope, 'CATALOG', null, { ...base, category: 'TRAINING', minimumTier: 'BRONCE', pointsCost: '1', capacity: '1', terms }, id, '2026-12-08');
  const multiline = '  Primera línea\r\nSegunda línea  ';
  assert.equal(campaign(multiline).payload.message, 'Primera línea\r\nSegunda línea');
  assert.equal(benefit(multiline).payload.terms, 'Primera línea\r\nSegunda línea');
  for (const character of ['\t', '\u0000', '\u007f', '\u0080', '\u009f']) {
    assert.throws(() => campaign(`Primera${character}segunda línea`));
    assert.throws(() => benefit(`Primera${character}segunda línea`));
  }
});

test('shift notes allow CR/LF, retain limits, and reject TAB and C1', () => {
  const resource = { id, revision: 0, status: 'PROGRAMADO', canEdit: true };
  const command = notes => scheduleCommand(scope, 'SHIFT', resource, { action: 'EDIT', reason: 'Motivo válido', shiftDate: '2026-12-08', startTime: '08:00', endTime: '09:00', notes }, id);
  assert.equal(command('  Nota\r\nsegunda línea  ').payload.notes, 'Nota\r\nsegunda línea');
  for (const character of ['\t', '\u0000', '\u007f', '\u0080', '\u009f']) assert.throws(() => command(`Nota${character}segunda línea`));
  assert.equal(command('x'.repeat(400)).payload.notes.length, 400);
  assert.throws(() => command('x'.repeat(401)));
});

test('analytics transport failure keeps its cause behind a safe message and retains AbortError identity', async () => {
  const original = globalThis.fetch;
  const failure = new Error('private transport diagnostic');
  try {
    globalThis.fetch = async () => { throw failure; };
    await assert.rejects(report(scope, {}, 'token'), error => error.cause === failure && !error.message.includes(failure.message));
    const abort = new DOMException('cancelled', 'AbortError');
    globalThis.fetch = async () => { throw abort; };
    await assert.rejects(report(scope, {}, 'token'), error => error === abort);
  } finally { globalThis.fetch = original; }
});
