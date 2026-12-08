import test from 'node:test';
import assert from 'node:assert/strict';
import { analyticsInitialPeriod, analyticsQuery, analyticsScope } from '../src/domain/model/operationsAnalytics.js';
import { operationsInsights } from '../src/domain/model/operationsInsights.js';
import { createOperationsAnalyticsUseCases } from '../src/domain/usecase/operationsAnalyticsUseCases.js';
import { createOperationsAnalyticsRepository } from '../src/data/repository/operationsAnalyticsRepository.js';

const ORGANIZATION = '11111111-1111-1111-1111-111111111111';
const BRANCH = '22222222-2222-2222-2222-222222222222';
const OTHER_BRANCH = '33333333-3333-3333-3333-333333333333';
const TODAY = '2026-12-08';
const scope = { organizationId: ORGANIZATION, branchId: BRANCH };
const query = { from: '2026-11-09', until: TODAY };
const coherenceError = /indicadores recibidos no son coherentes/;

function report() {
  return {
    ...query,
    timeZone: 'America/Lima',
    attendanceBasis: 'CURRENT_MEMBER_BRANCH',
    financeBasis: 'SANDBOX_PAYMENT_AND_REFUND_REGISTRATION_DATE',
    fiscalIssuance: 'NOT_AVAILABLE',
    bankSettlement: 'NOT_VERIFIED',
    generatedAt: '2026-12-08T15:30:00Z',
    branches: [{
      id: BRANCH, name: 'Sede de prueba', activeMembers: 10, attendance: 5,
      uniqueVisitors: 3, expiringMembers: 2, withoutAttendance14Days: 4,
      quarantinedUnits: 6,
      finance: {
        grossPen: '12.30', returnedPen: '2.10', balancePen: '10.20',
        reviewedPayments: 2, unregisteredOrders: 3, openCashRegisters: 1,
        cashClosuresWithVariance: 1,
      },
    }],
    heatmap: [{ weekday: 1, hour: 8, visits: 2 }, { weekday: 7, hour: 23, visits: 3 }],
  };
}

function application(remote) {
  return createOperationsAnalyticsUseCases(createOperationsAnalyticsRepository(remote));
}

function load(value, selectedScope = scope, selectedQuery = query) {
  return application({ report: async () => value }).report(selectedScope, selectedQuery, TODAY);
}

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

test('analytics ports reject missing report capability at composition', () => {
  for (const invalid of [null, {}, { report: true }]) {
    assert.throws(() => createOperationsAnalyticsUseCases(invalid), /Repositorio incompleto/);
    assert.throws(() => createOperationsAnalyticsRepository(invalid), /Repositorio incompleto/);
  }
});

test('report binds explicit company, branch, period, session and cancellation to the remote request', async () => {
  const controller = new AbortController();
  const token = 'test-session-token';
  const requestedScope = deepFreeze({ ...scope, role: 'SUPER_ADMIN', ignored: true });
  const requestedQuery = deepFreeze({ ...query, ignored: true });
  const response = deepFreeze(report());
  let calls = 0;
  const result = await application({ report: async (...args) => {
    calls++;
    assert.deepEqual(args, [scope, query, token, controller.signal]);
    assert.notStrictEqual(args[0], requestedScope);
    assert.notStrictEqual(args[1], requestedQuery);
    return response;
  } }).report(requestedScope, requestedQuery, TODAY, token, controller.signal);
  assert.equal(calls, 1);
  assert.deepEqual(result, response);
  assert.notStrictEqual(result, response);
  assert.notStrictEqual(result.branches[0], response.branches[0]);
  assert.notStrictEqual(result.branches[0].finance, response.branches[0].finance);
  assert.notStrictEqual(result.heatmap[0], response.heatmap[0]);
  result.branches[0].finance.grossPen = '999.00';
  result.heatmap[0].visits = 999;
  assert.equal(response.branches[0].finance.grossPen, '12.30');
  assert.equal(response.heatmap[0].visits, 2);
});

test('roles never substitute for an explicit authorized company context', () => {
  let calls = 0;
  const useCases = application({ report: async () => { calls++; return report(); } });
  for (const role of ['SUPER_ADMIN', 'SOPORTE_PLATAFORMA', 'ADMIN', 'RECEPCIONISTA']) {
    assert.throws(() => useCases.report({ role, branchId: BRANCH }, query, TODAY), /empresa y sede autorizadas/);
  }
  assert.equal(calls, 0);
});

test('company-wide scope stays explicit without inventing a branch', async () => {
  const value = report();
  value.branches.push({ ...value.branches[0], id: OTHER_BRANCH, name: 'Otra sede', attendance: 0, uniqueVisitors: 0 });
  assert.deepEqual(analyticsScope({ organizationId: ORGANIZATION }), { organizationId: ORGANIZATION, branchId: '' });
  const result = await load(value, { organizationId: ORGANIZATION });
  assert.deepEqual(result.branches.map(row => row.id), [BRANCH, OTHER_BRANCH]);
});

for (const [name, invalidScope] of [
  ['missing scope', undefined], ['invalid company', { ...scope, organizationId: 'company' }],
  ['invalid branch', { ...scope, branchId: 'branch' }],
]) {
  test(`invalid context stops before remote access: ${name}`, () => {
    let calls = 0;
    const useCases = application({ report: async () => { calls++; return report(); } });
    assert.throws(() => useCases.report(invalidScope, query, TODAY), /empresa y sede autorizadas/);
    assert.equal(calls, 0);
  });
}

test('period accepts one day and the inclusive 93-day limit', () => {
  assert.deepEqual(analyticsQuery({ from: TODAY, until: TODAY }, TODAY), { from: TODAY, until: TODAY });
  const longest = { from: '2026-09-07', until: TODAY };
  assert.deepEqual(analyticsQuery(longest, TODAY), longest);
  assert.deepEqual(analyticsQuery({ from: '2024-02-29', until: '2024-02-29' }, TODAY), { from: '2024-02-29', until: '2024-02-29' });
});

for (const [name, dates, today = TODAY] of [
  ['94 inclusive days', { from: '2026-09-06', until: TODAY }],
  ['future end', { from: TODAY, until: '2026-12-09' }],
  ['reversed interval', { from: TODAY, until: '2026-12-07' }],
  ['nonexistent day', { from: '2026-02-30', until: '2026-03-01' }],
  ['non-leap February', { from: '2025-02-29', until: '2025-03-01' }],
  ['timestamp instead of date', { from: '2026-12-08T00:00:00Z', until: TODAY }],
  ['before supported calendar', { from: '1899-12-31', until: '1900-01-01' }],
  ['invalid current date', query, '2026-02-30'],
]) {
  test(`invalid period stops before remote access: ${name}`, () => {
    let calls = 0;
    const useCases = application({ report: async () => { calls++; return report(); } });
    assert.throws(() => useCases.report(scope, dates, today), /período/);
    assert.equal(calls, 0);
  });
}

test('initial period spans 30 inclusive calendar days across leap days and year boundaries', () => {
  assert.deepEqual(analyticsInitialPeriod('2024-03-01'), { from: '2024-02-01', until: '2024-03-01' });
  assert.deepEqual(analyticsInitialPeriod('2026-01-01'), { from: '2025-12-03', until: '2026-01-01' });
  assert.throws(() => analyticsInitialPeriod('2026-02-30'), /fecha local/);
});

for (const [name, mutate] of [
  ['another branch', value => { value.branches[0].id = OTHER_BRANCH; }],
  ['duplicate branches', value => { value.branches.push({ ...value.branches[0] }); }],
  ['another start date', value => { value.from = '2026-11-10'; }],
  ['another end date', value => { value.until = '2026-12-07'; }],
  ['another time zone', value => { value.timeZone = 'UTC'; }],
  ['unknown attendance source', value => { value.attendanceBasis = 'HISTORICAL_BRANCH'; }],
  ['unverified finance source', value => { value.financeBasis = 'BANK_SETTLEMENT'; }],
  ['unsupported fiscal issuance', value => { value.fiscalIssuance = 'VERIFIED'; }],
  ['unsupported bank settlement', value => { value.bankSettlement = 'VERIFIED'; }],
  ['invalid generation timestamp', value => { value.generatedAt = 'invalid'; }],
  ['fractional member count', value => { value.branches[0].activeMembers = 10.5; }],
  ['negative attendance', value => { value.branches[0].attendance = -1; }],
  ['unsafe count', value => { value.branches[0].activeMembers = Number.MAX_SAFE_INTEGER + 1; }],
  ['visitors exceed attendance', value => { value.branches[0].uniqueVisitors = 6; }],
  ['expiring members exceed active members', value => { value.branches[0].expiringMembers = 11; }],
  ['absent members exceed active members', value => { value.branches[0].withoutAttendance14Days = 11; }],
  ['fractional quarantine units', value => { value.branches[0].quarantinedUnits = 0.5; }],
  ['missing finance availability', value => { delete value.branches[0].finance; }],
  ['inconsistent PEN balance', value => { value.branches[0].finance.balancePen = '10.21'; }],
  ['fractional cent', value => { value.branches[0].finance.grossPen = '12.301'; }],
  ['negative gross', value => { value.branches[0].finance.grossPen = '-12.30'; }],
  ['negative returned amount', value => { value.branches[0].finance.returnedPen = '-2.10'; }],
  ['unsafe money amount', value => { value.branches[0].finance.grossPen = '9007199254740992.00'; }],
  ['string queue count', value => { value.branches[0].finance.reviewedPayments = '2'; }],
  ['negative cash-register count', value => { value.branches[0].finance.openCashRegisters = -1; }],
  ['heatmap total differs from attendance', value => { value.heatmap[0].visits = 1; }],
  ['duplicate heatmap cell', value => { value.heatmap[1] = { ...value.heatmap[0], visits: 3 }; }],
  ['weekday outside ISO range', value => { value.heatmap[0].weekday = 0; }],
  ['hour outside day', value => { value.heatmap[0].hour = 24; }],
  ['fractional hour', value => { value.heatmap[0].hour = 8.5; }],
  ['negative visits', value => { value.heatmap[0].visits = -1; }],
  ['null heatmap cell', value => { value.heatmap[0] = null; }],
  ['too many weekly cells', value => { value.heatmap = Array.from({ length: 169 }, () => ({ weekday: 1, hour: 8, visits: 0 })); }],
]) {
  test(`report rejects incoherent response before exposing aggregates: ${name}`, async () => {
    const value = report();
    mutate(value);
    await assert.rejects(load(value), coherenceError);
  });
}

test('empty report stays empty without invented counts or signals', async () => {
  const value = { ...report(), branches: [], heatmap: [] };
  const result = await load(value);
  assert.deepEqual(result, value);
  assert.deepEqual(operationsInsights(result), { items: [], omitted: 0 });
});

test('unavailable finance and quarantine remain null and do not produce corresponding signals', async () => {
  const value = report();
  value.branches[0].finance = null;
  value.branches[0].quarantinedUnits = null;
  const result = await load(value);
  assert.equal(result.branches[0].finance, null);
  assert.equal(result.branches[0].quarantinedUnits, null);
  assert.deepEqual(operationsInsights(result).items.map(item => item.id), ['expiry:' + BRANCH, 'absence:' + BRANCH]);
});

test('PEN amounts retain cent precision and allow a coherent negative net balance', async () => {
  const value = report();
  Object.assign(value.branches[0].finance, { grossPen: '0.10', returnedPen: '0.30', balancePen: '-0.20' });
  const result = await load(value);
  assert.deepEqual(result.branches[0].finance, value.branches[0].finance);
  assert.equal(result.financeBasis, 'SANDBOX_PAYMENT_AND_REFUND_REGISTRATION_DATE');
  assert.equal(result.fiscalIssuance, 'NOT_AVAILABLE');
  assert.equal(result.bankSettlement, 'NOT_VERIFIED');
});

test('insights preserve counts, branch, action permissions and current-versus-period semantics', async () => {
  const result = deepFreeze(await load(report()));
  const signals = operationsInsights(result);
  assert.equal(signals.omitted, 0);
  assert.deepEqual(signals.items.map(item => [item.id, item.count, item.target, item.permission, item.severity]), [
    ['missing:' + BRANCH, 3, 'cash', 'payments.read', 'warning'],
    ['review:' + BRANCH, 2, 'cash', 'payments.read', 'warning'],
    ['variance:' + BRANCH, 1, 'cash', 'payments.read', 'warning'],
    ['quarantine:' + BRANCH, 6, 'inventory', 'inventory.read', 'warning'],
    ['expiry:' + BRANCH, 2, 'clients', 'members.read', 'info'],
    ['absence:' + BRANCH, 4, 'clients', 'members.read', 'info'],
  ]);
  for (const item of signals.items) {
    assert.equal(item.branchId, BRANCH);
    assert.equal(item.branchName, 'Sede de prueba');
  }
  const [missing, review, variance, quarantine, expiry, absence] = signals.items;
  assert.match(missing.basis, /Cola actual, independiente del período/);
  assert.match(review.basis, /Cola actual.*No implica un cobro fallido/);
  assert.match(variance.basis, /en el período aplicado.*No implica fraude/);
  assert.match(quarantine.label, /unidades/);
  assert.match(quarantine.basis, /Saldo actual.*inspección física/);
  assert.match(expiry.basis, /Situación actual.*cobertura/);
  assert.match(absence.basis, /Asignados actualmente.*No es una predicción/);
  assert.deepEqual(operationsInsights(result), signals);
});

test('insight truncation preserves deterministic rule priority and branch-specific identity', async () => {
  const value = report();
  value.branches.push({ ...structuredClone(value.branches[0]), id: OTHER_BRANCH, name: 'Otra sede', attendance: 0, uniqueVisitors: 0 });
  const result = deepFreeze(await load(value, { organizationId: ORGANIZATION }));
  const signals = operationsInsights(result, 3);
  assert.deepEqual(signals.items.map(item => item.id), ['missing:' + BRANCH, 'missing:' + OTHER_BRANCH, 'review:' + BRANCH]);
  assert.equal(signals.omitted, 9);
  assert.equal(operationsInsights(result, 50).omitted, 0);
  assert.equal(operationsInsights(result, 50).items.length, 12);
});

test('zero counts and unavailable metrics produce no signal', async () => {
  const value = report();
  Object.assign(value.branches[0], { expiringMembers: 0, withoutAttendance14Days: 0, quarantinedUnits: null });
  Object.assign(value.branches[0].finance, { reviewedPayments: 0, unregisteredOrders: 0, cashClosuresWithVariance: 0 });
  assert.deepEqual(operationsInsights(await load(value)), { items: [], omitted: 0 });
});

test('insights reject limits outside the bounded integer contract', () => {
  for (const limit of [0, -1, 51, 1.5, NaN, Infinity, '12', null]) {
    assert.throws(() => operationsInsights(report(), limit), /límite válido/);
  }
});

test('a rejected remote request remains a failure without invented aggregates', async () => {
  const failure = new Error('remote unavailable');
  await assert.rejects(application({ report: async () => { throw failure; } }).report(scope, query, TODAY), error => error === failure);
});
