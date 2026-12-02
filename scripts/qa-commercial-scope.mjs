import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:5178';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const output = 'node_modules/.cache/gymvip-qa/commercial-scope';
await mkdir(output, { recursive: true });
const companyA = '11111111-1111-4111-8111-111111111111';
const companyB = '11111111-1111-4111-8111-222222222222';
const branchA = '22222222-2222-4222-8222-111111111111';
const branchA2 = '22222222-2222-4222-8222-333333333333';
const branchB = '22222222-2222-4222-8222-222222222222';
const branches = [
  { id: branchA, organizationId: companyA, name: 'Central QA', status: 'ACTIVO' },
  { id: branchA2, organizationId: companyA, name: 'Norte QA', status: 'ACTIVO' },
  { id: branchB, organizationId: companyB, name: 'Centro B QA', status: 'ACTIVO' },
];
const user = { id: 'qa-root', email: 'root@example.test', roles: ['SUPER_ADMIN'], mfaEnabled: true };
const select = async (page, label, name) => {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name, exact: true }).click();
};
const capture = async (page, name) => {
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter(animation => animation.effect?.getTiming().iterations !== Infinity)
    .map(animation => animation.finished.catch(() => {}))));
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: true });
};
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
const results = [];
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 1050 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    const calls = [], errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let holdPath = null, releaseHeld, heldStarted;
    const arm = path => {
      holdPath = path;
      return new Promise(resolve => { heldStarted = resolve; });
    };
    await context.addInitScript(user => localStorage.setItem('gymvip_session', JSON.stringify({ token: 'qa-commercial-session', user, lastActivity: Date.now() })), user);
    await page.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.fallback() : route.abort());
    await page.route('**/api/v1/**', async route => {
      const request = route.request(), url = new URL(request.url());
      const entry = { path: url.pathname, method: request.method(), query: Object.fromEntries(url.searchParams) };
      calls.push(entry);
      let status = 200, body = [];
      const org = entry.query.organizationId, branch = entry.query.branchId;
      if (url.pathname.endsWith('/auth/me')) body = user;
      else if (url.pathname.endsWith('/preferences')) body = {};
      else if (url.pathname.endsWith('/platform/licenses')) body = [companyA, companyB].map((id, index) => ({ id, organizationId: id, organizationName: `Empresa ${index ? 'B' : 'A'} QA`, status: 'ACTIVA', planCode: 'PRO' }));
      else if (url.pathname.endsWith('/branches')) {
        if (url.pathname.includes('/platform/organizations/')) body = branches.filter(item => url.pathname.includes(item.organizationId));
        else if (!org) { status = 403; body = { message: 'Selecciona una empresa para consultar sus sedes.' }; }
        else body = branches.filter(item => item.organizationId === org);
      } else if (url.pathname === '/api/v1/admin/orders' || url.pathname === '/api/v1/supplements/stock') {
        const valid = branches.some(item => item.organizationId === org && item.id === branch);
        if (!valid) { status = 403; body = { message: 'Selecciona una empresa para consultar su operación.' }; }
        else if (url.pathname.endsWith('/orders')) body = { content: [{ id: 'order-' + branch, orderNumber: 'PEDIDO-' + branch.slice(-4), clientName: 'Socio QA', totalPen: 30, paymentMethod: 'EFECTIVO_MOSTRADOR', orderStatus: 'PENDIENTE_PAGO', paymentStatus: 'PENDIENTE' }] };
        else body = [{ supplementId: 'supplement-' + branch, name: 'STOCK-' + branch.slice(-4), currentStock: org === companyA ? 7 : 12 }];
      } else if (url.pathname.endsWith('/catalog/supplements')) body = { content: [], totalElements: 0, totalPages: 0 };
      else if (url.pathname.endsWith('/data-import/scopes')) body = {
        scopes: ['SEDE'], defaultScope: 'SEDE', companies: [companyA, companyB].map((id, index) => ({ organizationId: id, code: `company-${index}`, name: `Empresa ${index ? 'B' : 'A'} QA`, branches: branches.filter(branch => branch.organizationId === id).map(branch => ({ branchId: branch.id, name: branch.name, code: branch.id })) })),
      };
      else if (url.pathname.endsWith('/data-import/preview')) body = { readyForImport: true, previewHash: 'qa-preview-' + org + ':' + branch, totalRecords: 1, invalidRecords: 0, sheetSummaries: [], batches: [], sampleRowsBySheet: {} };
      else if (url.pathname.endsWith('/data-import/confirm')) body = { status: 'COMPLETED', totalInserted: 1, totalSkipped: 0, totalErrors: 0, batches: [] };
      if (holdPath === url.pathname) {
        holdPath = null;
        await new Promise(resolve => { releaseHeld = resolve; heldStarted(); });
      }
      try { await route.fulfill({ status, json: body }); } catch (error) { if (!request.failure()) throw error; }
    });
    try {
      await page.goto(base + '/pedidos-suplementos', { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.getByRole('button', { name: 'Rechazar opcionales', exact: true }).click();
      await select(page, 'Empresa de trabajo', 'Empresa A QA');
      await select(page, 'Sede de trabajo', 'Central QA');
      await page.getByRole('cell', { name: 'PEDIDO-1111', exact: true }).waitFor();
      assert.ok(calls.some(call => call.path === '/api/v1/admin/orders' && call.query.organizationId === companyA && call.query.branchId === branchA && call.query.status === 'PENDIENTE_PAGO'));
      const orderHeld = arm('/api/v1/admin/orders');
      await page.getByRole('button', { name: 'Actualizar', exact: true }).click();
      await orderHeld;
      const releaseOldOrder = releaseHeld;
      await select(page, 'Empresa de trabajo', 'Empresa B QA');
      assert.equal(await page.getByRole('cell', { name: 'PEDIDO-1111', exact: true }).count(), 0);
      const newOrderHeld = arm('/api/v1/admin/orders');
      await select(page, 'Sede de trabajo', 'Centro B QA');
      await newOrderHeld;
      assert.equal(await page.getByRole('cell', { name: 'PEDIDO-1111', exact: true }).count(), 0, 'Previously loaded orders must disappear while the new workspace is pending');
      releaseHeld();
      await page.getByRole('cell', { name: 'PEDIDO-2222', exact: true }).waitFor();
      releaseOldOrder();
      assert.equal(await page.getByRole('cell', { name: 'PEDIDO-1111', exact: true }).count(), 0);
      await capture(page, `orders-${width}`);

      await page.getByRole('button', { name: 'Centro de espacios', exact: true }).click();
      await page.getByRole('button', { name: 'Abrir espacio Comercio e inventario', exact: true }).click();
      await page.getByRole('heading', { name: 'Stock de suplementos por sede', exact: true }).waitFor();
      await page.getByRole('combobox', { name: 'Suplemento', exact: true }).waitFor();
      assert.ok(calls.some(call => call.path === '/api/v1/enterprise/branches' && call.query.organizationId === companyB));
      await select(page, 'Empresa de trabajo', 'Empresa A QA');
      await select(page, 'Sede de trabajo', 'Central QA');
      await page.getByRole('combobox', { name: 'Suplemento', exact: true }).waitFor();
      await select(page, 'Sede', 'Norte QA');
      await page.waitForFunction(() => document.body.innerText.includes('Norte QA') && !document.body.innerText.includes('Central QA'));
      await page.getByRole('combobox', { name: 'Suplemento', exact: true }).waitFor();
      assert.ok(calls.some(call => call.path === '/api/v1/supplements/stock' && call.query.organizationId === companyA && call.query.branchId === branchA2));
      await select(page, 'Suplemento', 'STOCK-3333 · 7 unidades');
      await page.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
      const stockHeld = arm('/api/v1/supplements/stock');
      await page.getByRole('button', { name: 'Registrar entrada', exact: true }).click();
      await stockHeld;
      const releaseOldStock = releaseHeld;
      await select(page, 'Empresa de trabajo', 'Empresa B QA');
      const newStockHeld = arm('/api/v1/supplements/stock');
      await select(page, 'Sede de trabajo', 'Centro B QA');
      await newStockHeld;
      assert.equal(await page.getByText('STOCK-3333 · 7 unidades', { exact: true }).count(), 0, 'Previously loaded stock and selection must disappear while the new workspace is pending');
      releaseHeld();
      await page.getByRole('combobox', { name: 'Suplemento', exact: true }).waitFor();
      releaseOldStock();
      await select(page, 'Suplemento', 'STOCK-2222 · 12 unidades');
      assert.equal(await page.getByText('No se pudieron cargar tus sedes.', { exact: true }).count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await capture(page, `stock-${width}`);
      await page.getByRole('button', { name: '＋ Nuevo suplemento', exact: true }).click();
      await page.getByRole('heading', { name: 'Nuevo suplemento', exact: true }).waitFor();
      await page.getByText('Información del producto según su rotulado. Sede: Centro B QA.', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Cancelar', exact: true }).click();

      await page.getByRole('button', { name: 'Centro de espacios', exact: true }).click();
      await page.getByRole('button', { name: 'Abrir espacio Importación masiva', exact: true }).click();
      await page.getByRole('heading', { name: 'Ámbito de importación', exact: true }).waitFor();
      await page.locator('input[type="file"]').setInputFiles({ name: 'qa.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('synthetic-mocked-xlsx') });
      await page.getByRole('button', { name: 'Validar archivo', exact: true }).click();
      await page.getByRole('checkbox', { name: 'Revisé el ámbito y las filas incluidas.', exact: true }).check();
      await page.getByRole('button', { name: 'Confirmar importación', exact: true }).click();
      await page.getByRole('heading', { name: 'Resultado del lote', exact: true }).waitFor();
      for (const suffix of ['/preview', '/confirm']) assert.ok(calls.some(call => call.path === '/api/v1/data-import' + suffix && call.query.scope === 'SEDE' && call.query.organizationId === companyB && call.query.branchId === branchB));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.deepEqual(errors, []);
      await capture(page, `import-${width}`);
      results.push({ width, passed: true, mockedApi: true, scopedOrdersStock: true, lateResponsesDiscarded: true, registrationContext: true, importPreviewConfirmContext: true });
    } finally { releaseHeld?.(); await context.close(); }
  }
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results));
} finally { await browser.close(); }
