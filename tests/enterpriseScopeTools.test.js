import assert from 'node:assert/strict';
import test from 'node:test';
import { limitCompanySearch, matchesCompanySearch } from '../src/domain/model/companySearch.js';
import { memberExportCsv } from '../src/domain/model/memberExport.js';
import { createApplication } from '../src/di/createApplication.js';

test('the directory bounds a numeric RUC and keeps multiple words in a name', () => {
  assert.equal(limitCompanySearch('201 38122256 1234'), '20138122256');
  assert.equal(limitCompanySearch('  Gym 24 horas en Lima '), '  Gym 24 horas en Lima ');
  assert.equal(limitCompanySearch('24 '), '24 ');
  assert.equal(limitCompanySearch('24 7 Fitness'), '24 7 Fitness');
  assert.equal(limitCompanySearch('X'.repeat(160)).length, 120);
  assert.equal(matchesCompanySearch(['Centro Físico VIP', '20138122256'], 'fisico vip'), true);
  assert.equal(matchesCompanySearch(['Centro Físico VIP', '20138122256'], '201381'), true);
  assert.equal(matchesCompanySearch(['Centro Físico VIP', '20138122256'], '201 381'), true);
  assert.equal(matchesCompanySearch(['Centro Físico VIP', '20138122256'], 'otro vip'), false);
});

test('member export escapes separators and formula prefixes and excludes unknown fields', () => {
  const csv = memberExportCsv([{ memberCode: '0001', firstName: '=SUM(1,2)', lastName: 'Quispe "Vega"', status: 'ACTIVO', organizationCode: 'gym', organizationName: 'Gym', branchCode: 'central', branchName: 'Central', contactEmail: 'private@example.test' }]);
  assert.match(csv, /"'\=SUM\(1,2\)"/);
  assert.match(csv, /"Quispe ""Vega"""/);
  assert.doesNotMatch(csv, /private@example/);
});

test('the application uses the selected company and revision for manager assignment and leaves global export unscoped', async () => {
  const previousFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return Response.json({ status: 'ASSIGNED', organizationId: 'org-a', branchId: 'site/a', manager: { accountId: 'account' }, revision: 2, items: [], scope: 'GLOBAL_MULTIEMPRESA', page: 0 });
  };
  const { operational, dataImport } = createApplication();
  try {
    await operational.readBranchManager('site/a', 'org-a', 'token');
    await operational.assignBranchManager('site/a', 'org-a', { managerAccountId: 'account', expectedRevision: 1 }, 'token');
    assert.match(calls[0].url, /branches\/site%2Fa\/manager\?organizationId=org-a$/);
    assert.equal(calls[1].options.method, 'PUT');
    assert.deepEqual(JSON.parse(calls[1].options.body), { managerAccountId: 'account', expectedRevision: 1 });
    await dataImport.readMemberExport('token', { scope: 'GLOBAL_MULTIEMPRESA', organizationId: 'org-a', branchId: 'site-a' }, 0);
    assert.match(calls[2].url, /data-export\/members\?scope=GLOBAL_MULTIEMPRESA&page=0&size=100$/);
  } finally { globalThis.fetch = previousFetch; }
});
