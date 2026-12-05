import test from 'node:test';
import assert from 'node:assert/strict';
import { importScopeQuery, previewDataImportApi, confirmDataImportApi, getDataImportHistoryApi, getDataImportScopesApi, getDataImportBatchApi, downloadCorrectedDataImportApi } from '../src/data/remote/dataImportApi.js';
import { createApplication } from '../src/di/createApplication.js';

test('global affiliation link uses the history context and sends only the approved request identifier', async () => {
  const previous = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    if (calls.length === 3) return Response.json({ code: 'RESOURCE_CONFLICT' }, { status: 409 });
    return Response.json({ status: options.method === 'POST' ? 'WAITING_ACTIVATION' : 'UNLINKED' });
  };
  const { dataImport } = createApplication();
  const { signal } = new AbortController();
  try {
    assert.equal((await dataImport.getImportCompanyLink('batch-a', 'gym / b', 'session', signal)).status, 'UNLINKED');
    assert.equal((await dataImport.linkImportCompany('batch-a', 'gym / b', 'request-b', 'session', signal)).status, 'WAITING_ACTIVATION');
    assert.match(calls[0].url, /data-import\/batches\/batch-a\/companies\/gym%20%2F%20b\/link$/);
    assert.equal(calls[0].options.signal, signal);
    assert.equal(calls[1].url, calls[0].url);
    assert.equal(calls[1].options.method, 'POST');
    assert.equal(calls[1].options.headers.Authorization, 'Bearer session');
    assert.deepEqual(JSON.parse(calls[1].options.body), { companyRequestId: 'request-b' });
    await assert.rejects(dataImport.linkImportCompany('batch-a', 'gym / b', 'request-c', 'session', signal), { status: 409, code: 'RESOURCE_CONFLICT' });
  } finally { globalThis.fetch = previous; }
});

test('global scope strips operating context and company scope strips branch', () => {
  assert.equal(importScopeQuery({ scope: 'GLOBAL_MULTIEMPRESA', organizationId: 'company-a', branchId: 'branch-a' }), '?scope=GLOBAL_MULTIEMPRESA');
  assert.equal(importScopeQuery({ scope: 'EMPRESA', organizationId: 'company-a', branchId: 'branch-a' }), '?scope=EMPRESA&organizationId=company-a');
});

test('import requests always carry the explicitly selected company and branch', async () => {
  assert.equal(importScopeQuery({ organizationId: 'company-a', branchId: 'branch-a' }), '?organizationId=company-a&branchId=branch-a');
  const previous = globalThis.fetch; const calls = [];
  globalThis.fetch = async (url, options) => { calls.push({ url, options }); return new Response(JSON.stringify({ readyForImport: true, previewHash: 'verified' })); };
  try {
    const file = new File(['xlsx'], 'import.xlsx'); const scope = { organizationId: 'company-a', branchId: 'branch-a' };
    const decisions = [{ sheetName: 'MIEMBROS', rowNumber: 3, action: 'EXCLUDE' }];
    await previewDataImportApi(file, 'session', scope, decisions);
    assert.match(calls[0].url, /preview\?organizationId=company-a&branchId=branch-a$/);
    assert.deepEqual(JSON.parse(calls[0].options.body.get('decisions')), decisions);
    await confirmDataImportApi(file, 'CREATE_ONLY', decisions, 'session', scope, 'verified', true);
    assert.equal(calls[1].options.body.get('previewHash'), 'verified');
    assert.equal(calls[1].options.body.get('sendInvitations'), 'true');
    assert.equal(calls[1].options.body.get('mode'), 'CREATE_ONLY');
    assert.equal(calls[1].options.headers.Authorization, 'Bearer session');
    assert.equal(calls[1].options.headers['Content-Type'], undefined);
    await getDataImportHistoryApi('session', scope);
    assert.match(calls[2].url, /history\?organizationId=company-a&branchId=branch-a$/);
    await getDataImportScopesApi('session');
    assert.match(calls[3].url, /data-import\/scopes$/);
    await getDataImportBatchApi('batch-1', 'session', { scope: 'GLOBAL_MULTIEMPRESA' });
    assert.match(calls[4].url, /history\/batch-1\?scope=GLOBAL_MULTIEMPRESA$/);
    await confirmDataImportApi(file, 'CREATE_ONLY', [], 'session', { scope: 'GLOBAL_MULTIEMPRESA' }, 'verified');
    assert.equal(calls[5].options.body.has('sendInvitations'), false);
  } finally { globalThis.fetch = previous; }
});

test('confirm requires a validated preview and accepts only bounded XLSX files', async () => {
  await assert.rejects(confirmDataImportApi(new File(['xlsx'], 'import.xlsx')), /Valida el archivo/);
  await assert.rejects(previewDataImportApi(new File(['csv'], 'import.csv'), 'session'), /xlsx/);
});

test('corrected workbook download is scoped and bound to the validated corrections', async () => {
  const previous = globalThis.fetch; const calls = [];
  globalThis.fetch = async (url, options) => { calls.push({ url, options }); return new Response('xlsx'); };
  try {
    const choices = [{ sheetName: 'MIEMBROS', rowNumber: 2, action: 'CORRECT', fieldOverrides: { pais: 'PE' } }];
    await assert.rejects(downloadCorrectedDataImportApi(new File(['xlsx'], 'import.xlsx'), 'session', {}, choices), /Valida/);
    const blob = await downloadCorrectedDataImportApi(new File(['xlsx'], 'import.xlsx'), 'session', { scope: 'GLOBAL_MULTIEMPRESA' }, choices, 'current-hash');
    assert.equal(await blob.text(), 'xlsx');
    assert.match(calls[0].url, /corrected-workbook\?scope=GLOBAL_MULTIEMPRESA$/);
    assert.equal(calls[0].options.body.get('previewHash'), 'current-hash');
    assert.deepEqual(JSON.parse(calls[0].options.body.get('decisions')), choices);
  } finally { globalThis.fetch = previous; }
});
