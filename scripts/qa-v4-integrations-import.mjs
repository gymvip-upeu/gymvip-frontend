import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:5176';
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname), 'Usa un servidor de QA en loopback');
const evidence = 'node_modules/.cache/gymvip-qa/v4-integration-import';
const timestamp = new Date().toISOString();
const expires = new Date(Date.now() + 300_000).toISOString();
const account = { id: 'demo-account', email: 'current@example.test', firstName: 'Ada', lastName: 'Pruebas', status: 'ACTIVO', mfaEnabled: true };
const organization = { organizationId: 'demo-org', name: 'Empresa sintética', code: 'demo-company', branches: [{ branchId: 'demo-branch', name: 'Sede sintética', code: 'demo-branch' }] };
const importBatch = { companyCode: organization.code, status: 'PENDING_APPROVAL', totalRows: 2, insertedRows: 0, skippedRows: 0, pendingRows: 1, errorRows: 0 };
const history = { id: 'demo-lote', status: 'SUCCESS_WITH_PENDING', filename: 'demo.xlsx', timestamp, pendingRecords: 1 };
const reportRow = { rowNumber: 7, status: 'ERROR', data: { nombre: 'Persona sintética' }, issues: ['Documento sin formato válido'] };
const fixtureFile = { name: 'demo.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('xlsx mocked boundary') };
const awaitDelay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const providerResponse = {
  environment: { platform: 'RENDER', revision: 'fixture-render-v4' },
  checkedAt: timestamp, cacheExpiresAt: expires, correlationId: 'diagnostico-sintetico',
  providers: [
    { id: 'email', label: 'Resend', state: 'CONFIGURADO', environment: 'RENDER', configured: true, availability: 'UNKNOWN', authentication: 'UNKNOWN', recommendedAction: 'Verifica una entrega autorizada.' },
    { id: 'azure', label: 'Azure piloto', state: 'APROVISIONADO', environment: 'AZURE_PILOT', configured: true, checkedAt: timestamp, evidence: ['Instantánea autorizada del piloto'] },
  ],
  history: [],
};

async function open(browser, role, width, path, behavior = {}) {
  const context = await browser.newContext({ viewport: { width, height: 940 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const calls = [];
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.setDefaultTimeout(45_000);
  await page.addInitScript(user => localStorage.setItem('gymvip_session', JSON.stringify({ token: 'qa-fixture', lastActivity: Date.now(), user })), { ...account, roles: [role] });
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin !== new URL(base).origin) return route.abort();
    return route.fallback();
  });
  await page.route('**/api/v1/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();
    const body = request.postData();
    calls.push({ method, path, query: url.search, body });
    let json = [];
    let status = 200;
    if (path.endsWith('/auth/me')) json = { ...account, roles: [role] };
    else if (path.endsWith('/auth/me/email-change') && method === 'POST') {
      if (behavior.requestFailure) {
        status = 409;
        json = { code: 'EMAIL_CHANGE_DESTINATION_UNAVAILABLE', message: 'private@example.test OTP=559100' };
      } else {
        await awaitDelay(160);
        status = behavior.pendingDelivery ? 409 : 200;
        json = { challengeId: 'challenge-fixture', expiresInMinutes: 3,
          ...(behavior.pendingDelivery ? { code: 'EMAIL_CHANGE_DELIVERY_UNKNOWN' } : {}) };
      }
    } else if (path.endsWith('/challenge-fixture/confirm')) {
      if (JSON.parse(body).code === '123456') json = { reauthenticationRequired: true };
      else {
        status = 400;
        json = { code: 'EMAIL_CHANGE_INVALID_CODE' };
      }
    } else if (path.endsWith('/system/integrations')) {
      json = providerResponse;
    } else if (path.endsWith('/system/integrations/checks/email')) {
      await awaitDelay(120);
      status = 429;
      json = { message: 'private raw provider body' };
    } else if (path.endsWith('/system/status')) {
      json = { status: 'HEALTHY', timestamp, database: { latencyMs: 12 }, jvm: { usedMemoryMb: 100, maxMemoryMb: 250 } };
    } else if (path.includes('audit')) {
      status = 503;
      json = { message: 'private audit backend body' };
    } else if (path.endsWith('/data-import/scopes')) {
      json = { defaultScope: role === 'SUPER_ADMIN' ? 'GLOBAL_MULTIEMPRESA' : 'SEDE',
        scopes: role === 'SUPER_ADMIN' ? ['GLOBAL_MULTIEMPRESA', 'EMPRESA', 'SEDE'] : ['SEDE'], companies: [organization] };
    } else if (path.endsWith('/data-import/preview')) {
      assert.equal(role === 'SUPER_ADMIN' ? url.search : url.searchParams.get('scope'), role === 'SUPER_ADMIN' ? '?scope=GLOBAL_MULTIEMPRESA' : 'SEDE');
      const excluded = body.includes('EXCLUDE');
      json = {
        totalRecords: 2, readyForImport: excluded, previewHash: excluded ? 'hash-after-exclusion' : 'initial-preview',
        resumedBatchId: calls.some(call => call.path.endsWith('/history/demo-lote')) && body.includes('xlsx mocked boundary') ? history.id : null,
        sheetSummaries: [{ sheetName: 'MIEMBROS', totalRows: 2 }],
        sampleRowsBySheet: { MIEMBROS: [{ ...reportRow, status: excluded ? 'EXCLUDED' : 'ERROR' }, { rowNumber: 8, status: 'PENDING_APPROVAL', data: { nombre: 'Persona en espera' } }] },
        batches: [importBatch],
      };
    } else if (path.endsWith('/data-import/confirm')) {
      assert.match(body, /hash-after-exclusion/);
      assert.doesNotMatch(body, /sendInvitations/);
      json = { status: 'SUCCESS_WITH_PENDING', totalInserted: 0, totalSkipped: 1, totalStaged: 1, totalErrors: 0, batches: [importBatch] };
    } else if (path.endsWith('/data-import/history')) json = [history];
    else if (path.endsWith('/data-import/history/demo-lote')) {
      json = { ...history, batches: [importBatch], resumable: true, decisions: [{ sheetName: 'MIEMBROS', rowNumber: 7, action: 'EXCLUDE' }] };
    } else if (path.endsWith('/enterprise/branches')) {
      json = [{ id: 'demo-branch', name: 'Sede sintética' }];
    }
    await route.fulfill({ status, json });
  });
  await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.getByRole('button', { name: 'Rechazar opcionales', exact: true }).click();
  return { page, context, calls, pageErrors };
}

async function assertLayout(page, width) {
  await page.waitForFunction(() => !matchMedia('(max-width: 768px)').matches || document.querySelector('.app-sidebar')?.getBoundingClientRect().right <= 1);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordamiento de página');
  if (width === 390) {
    assert.equal(await page.locator('.app-sidebar').evaluate(sidebar => sidebar.inert), true);
  }
}

async function assertImportRowsVisible(page, width, excluded = false) {
  if (width < 600) {
    // Mobile uses readable rows with visible actions; the desktop table is intentionally absent from its accessibility tree.
    await page.getByRole('button', { name: (excluded ? 'Restaurar' : 'Excluir') + ' fila 7', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Editar fila 7', exact: true }).waitFor();
  } else {
    await page.getByRole('table', { name: 'Filas de MIEMBROS' }).waitFor();
    assert.equal(await page.getByRole('checkbox', { name: 'Incluir fila 7 de MIEMBROS', exact: true }).isChecked(), !excluded);
  }
}

async function testImport(browser, width) {
  const { page, context, pageErrors, calls } = await open(browser, 'SUPER_ADMIN', width, '/configuracion/importar-datos');
  try {
    const scope = page.getByRole('combobox', { name: 'Alcance' });
    await scope.waitFor();
    assert.match(await scope.innerText(), /Global multiempresa/);
    assert.equal(await page.getByRole('combobox', { name: 'Empresa de importación' }).count(), 0);
    await page.locator('input[type=file]').setInputFiles(fixtureFile);
    await page.getByRole('button', { name: 'Validar archivo', exact: true }).click();
    await assertImportRowsVisible(page, width);
    await assertLayout(page, width);
    await page.screenshot({ path: evidence + '/importar-' + width + '.png', fullPage: true });
    const report = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar reporte de validación' }).click();
    assert.equal((await report).suggestedFilename(), 'GYMVIP_reporte_validacion.csv');
    if (width < 600) await page.getByRole('button', { name: 'Excluir fila 7', exact: true }).click();
    else await page.getByRole('checkbox', { name: 'Incluir fila 7 de MIEMBROS', exact: true }).uncheck();
    assert.ok(await page.getByRole('button', { name: 'Confirmar importación' }).isDisabled());
    await page.getByRole('button', { name: 'Volver a validar', exact: true }).first().click();
    await page.getByRole('checkbox', { name: 'Revisé el ámbito y las filas incluidas.' }).check();
    await page.getByRole('button', { name: 'Confirmar importación' }).click();
    await page.getByRole('alert').filter({ hasText: 'Procesado con pendientes' }).waitFor();
    await page.getByRole('button', { name: 'Ver historial' }).click();
    await page.getByRole('button', { name: 'Ver lote demo.xlsx' }).click();
    await page.getByRole('button', { name: 'Continuar lote' }).click();
    await page.getByRole('alert').filter({ hasText: /Decisiones recuperadas para volver a validar:\s*1/ }).waitFor();
    assert.ok(await page.getByRole('button', { name: 'Validar archivo', exact: true }).isDisabled(), 'resume still requires the original workbook');
    await page.locator('input[type=file]').setInputFiles({ ...fixtureFile, buffer: Buffer.from('wrong original with same name') });
    await page.getByRole('button', { name: 'Validar archivo', exact: true }).click();
    await page.getByText('El archivo o las exclusiones no coinciden con el lote original.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Confirmar importación', exact: true }).count(), 0, 'a different original cannot be confirmed');
    await page.locator('input[type=file]').setInputFiles(fixtureFile);
    await page.getByRole('button', { name: 'Validar archivo', exact: true }).click();
    await assertImportRowsVisible(page, width, true);
    const restoredRequest = calls.filter(item => item.path.endsWith('/data-import/preview')).at(-1).body;
    assert.match(restoredRequest, /"sheetName":"MIEMBROS"/);
    assert.match(restoredRequest, /"rowNumber":7/);
    assert.match(restoredRequest, /"action":"EXCLUDE"/, 'history restores the exact exclusion sent for server revalidation');
    assert.deepEqual(pageErrors, []);
  } finally { await context.close(); }
}

async function testDiagnostics(browser, width) {
  const { page, context, pageErrors, calls } = await open(browser, 'SUPER_ADMIN', width, '/integraciones');
  try {
    await page.getByRole('heading', { name: 'Azure piloto', exact: true }).waitFor();
    await page.getByText('Render', { exact: true }).first().waitFor();
    assert.equal(calls.filter(call => call.method === 'POST' && call.path.includes('/system/integrations/')).length, 0);
    await page.getByText('Instantánea autorizada del piloto').waitFor();
    await assertLayout(page, width);
    await page.screenshot({ path: evidence + '/integraciones-' + width + '.png', fullPage: true });
    await page.getByRole('combobox', { name: 'Proveedor' }).click();
    await page.getByRole('option', { name: 'Resend', exact: true }).click();
    assert.equal(await page.getByRole('heading', { name: 'Azure piloto', exact: true }).count(), 0);
    await page.getByRole('button', { name: 'Comprobar Resend' }).click();
    await page.getByText('La comprobación se realizó hace poco.', { exact: false }).waitFor();
    assert.ok(await page.getByRole('button', { name: 'Comprobar Resend' }).isDisabled());
    assert.equal(await page.getByText('private raw provider body').count(), 0);
    const healthTab = page.getByRole('tab', { name: 'Salud y auditoría' });
    assert.ok(await healthTab.evaluate(tab => tab.getBoundingClientRect().right <= tab.closest('.MuiTabs-scroller').getBoundingClientRect().right + 1));
    await healthTab.click();
    await page.getByText('Saludable', { exact: true }).waitFor();
    await page.getByText('No se pudo actualizar la auditoría.', { exact: false }).waitFor();
    assert.deepEqual(pageErrors, []);
  } finally { await context.close(); }
}

async function testEmail(browser, width) {
  const behavior = { requestFailure: true, pendingDelivery: width === 390 };
  const { page, context, pageErrors, calls } = await open(browser, 'SUPER_ADMIN', width, '/mi-perfil', behavior);
  try {
    await page.getByRole('button', { name: 'Cambiar correo' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    await assertLayout(page, width);
    await dialog.screenshot({ path: evidence + '/correo-' + width + '.png' });
    await dialog.getByLabel('Nuevo correo electrónico').fill('  CURRENT@EXAMPLE.TEST  ');
    await dialog.getByLabel('Contraseña actual').fill('synthetic-form-value');
    await dialog.getByRole('button', { name: 'Enviar código' }).click();
    await dialog.getByText('No hay ningún cambio pendiente.', { exact: false }).waitFor();
    assert.equal(calls.filter(call => call.path.endsWith('/email-change')).length, 0);
    await dialog.getByLabel('Nuevo correo electrónico').fill('  NEW@EXAMPLE.TEST  ');
    await dialog.getByLabel('Contraseña actual').fill('synthetic-form-value');
    await dialog.getByRole('button', { name: 'Enviar código' }).click();
    await dialog.getByText('Revisa los datos o usa otro correo.', { exact: false }).waitFor();
    assert.equal(await dialog.getByText('private@example.test', { exact: false }).count(), 0);
    behavior.requestFailure = false;
    await dialog.getByLabel('Contraseña actual').fill('synthetic-form-value');
    await page.locator('#profile-email-change').evaluate(form => {
      form.requestSubmit();
      form.requestSubmit();
    });
    const notice = behavior.pendingDelivery ? 'El envío aún no se confirma.' : 'Solicitamos el envío del código.';
    await dialog.getByText(notice, { exact: false }).waitFor();
    const attempts = calls.filter(call => call.path.endsWith('/email-change'));
    assert.equal(attempts.length, 2, 'una solicitud por interacción aunque se emitan dos submits');
    assert.equal(JSON.parse(attempts.at(-1).body).newEmail, 'new@example.test');
    await dialog.getByLabel('Código de verificación').fill('222222');
    await dialog.getByRole('button', { name: 'Verificar y cambiar correo' }).click();
    await dialog.getByText('El código no es válido o ya caducó.', { exact: false }).waitFor();
    await dialog.getByLabel('Código de verificación').fill('123456');
    await dialog.getByRole('button', { name: 'Verificar y cambiar correo' }).click();
    await page.waitForFunction(() => !localStorage.getItem('gymvip_session'));
    assert.deepEqual(pageErrors, []);
  } finally { await context.close(); }
}

const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
try {
  await mkdir(evidence, { recursive: true });
  for (const width of [1440, 390]) {
    await testImport(browser, width);
    console.log('APROBADO importar ' + width);
    await testDiagnostics(browser, width);
    console.log('APROBADO diagnóstico ' + width);
    await testEmail(browser, width);
    console.log('APROBADO correo ' + width);
  }
  const { context, page, calls } = await open(browser, 'GERENTE_SEDE', 390, '/configuracion/importar-datos');
  try {
    await page.getByRole('combobox', { name: 'Alcance' }).click();
    assert.deepEqual(await page.getByRole('option').allTextContents(), ['Por sede']);
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Historial' }).click();
    await page.getByRole('button', { name: 'Ver lote demo.xlsx' }).waitFor();
    assert.ok(calls.some(call => call.path.endsWith('/data-import/history') && call.query === '?scope=SEDE&organizationId=demo-org&branchId=demo-branch'));
    console.log('APROBADO ámbito único autorizado para GERENTE_SEDE');
  } finally { await context.close(); }
} finally {
  await browser.close();
}
