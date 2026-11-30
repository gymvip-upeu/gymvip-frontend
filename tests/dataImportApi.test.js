import test from 'node:test';
import assert from 'node:assert/strict';
import { importScopeQuery, previewDataImportApi, confirmDataImportApi, getDataImportHistoryApi } from '../src/api/dataImportApi.js';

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
  } finally { globalThis.fetch = previous; }
});

test('confirm requires a validated preview and accepts only bounded XLSX files', async () => {
  await assert.rejects(confirmDataImportApi(new File(['xlsx'], 'import.xlsx')), /Valida el archivo/);
  await assert.rejects(previewDataImportApi(new File(['csv'], 'import.csv'), 'session'), /xlsx/);
});
