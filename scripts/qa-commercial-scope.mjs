import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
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
    let orderMode = 'normal';
    let rejectPlans = true;
    let transferDecided = false;
    let linkStatus = 'UNLINKED';
    const importLinkPath = '/api/v1/data-import/batches/batch-qa/companies/company-qa/link';
    const pendingCompany = { companyCode: 'company-qa', status: 'PENDING_APPROVAL', pendingRows: 2 };
    const caseFixture = { id: 'request-qa', status: 'APROBADA', approvedOrganizationId: companyA, contactAuthorized: true, ruc: '20999000011', contactEmail: 'qa@example.test', businessName: 'Empresa aprobada QA', trackingCode: 'GYM-CASE-QA' };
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
      else if (url.pathname.endsWith('/platform/licenses')) body = [companyA, companyB].map((id, index) => ({ id, organizationId: id, organizationName: `Empresa ${index ? 'B' : 'A'} QA`, status: 'ACTIVA', planCode: 'PRO', taxId: index ? '20999000022' : '20999000011' }));
      else if (url.pathname.endsWith('/platform/plans')) body = ['STARTER','PRO','ENTERPRISE'].map((code,i) => ({ id:code, code, name:`Plan ${code}`, monthlyFeePen:(i+1)*100, maxBranches:i+1, maxUsers:(i+1)*10, transactionCommissionPct:0.03 }));
      else if (url.pathname === '/api/v1/membership-transfers') body = [{ id:'transfer-qa', memberName:'Socio Traslado QA', planName:'Plan QA', originBranchName:'Centro B QA', destinationBranchName:'Nueva sede QA', status:transferDecided?'APROBADA':'PENDIENTE', decisionReason:'Solicitud revisada' }];
      else if (url.pathname === '/api/v1/membership-transfers/transfer-qa/decision') {
        transferDecided = true;
        body = { id:'transfer-qa', status:'APROBADA' };
      }
      else if (url.pathname.endsWith('/branches')) {
        if (url.pathname.includes('/platform/organizations/')) body = branches.filter(item => url.pathname.includes(item.organizationId));
        else if (!org) { status = 403; body = { message: 'Selecciona una empresa para consultar sus sedes.' }; }
        else body = branches.filter(item => item.organizationId === org);
      } else if (url.pathname === '/api/v1/admin/orders' || url.pathname === '/api/v1/supplements/stock') {
        const valid = branches.some(item => item.organizationId === org && item.id === branch);
        if (!valid) { status = 403; body = { message: 'Selecciona una empresa para consultar su operación.' }; }
        else if (url.pathname.endsWith('/orders')) {
          if (orderMode.startsWith('error')) { status = Number(orderMode.slice(5)); body = { message: `QA consulta no disponible ${status}.` }; }
          else if (orderMode === 'empty') body = { content: entry.query.status ? [] : [1, 2, 3].map(index => ({ id: 'digital-' + index, orderNumber: 'DIGITAL-' + index, clientName: 'Socio sintético ' + index, totalPen: 30, paymentMethod: 'TARJETA_PASARELA', orderStatus: 'EXPIRADO', paymentStatus: 'PENDIENTE' })) };
          else body = { content: [{ id: 'order-' + branch, orderNumber: 'PEDIDO-' + branch.slice(-4), clientName: 'Socio QA', totalPen: 30, paymentMethod: 'EFECTIVO_MOSTRADOR', orderStatus: 'PENDIENTE_PAGO', paymentStatus: 'PENDIENTE' }] };
        }
        else body = [{ supplementId: 'supplement-' + branch, name: 'STOCK-' + branch.slice(-4), currentStock: org === companyA ? 7 : 12 }];
      } else if (url.pathname.endsWith('/catalog/supplements')) body = { content: [], totalElements: 0, totalPages: 0 };
      else if (url.pathname === '/api/v1/plans') {
        if (!org || rejectPlans) {
          status = org ? 503 : 403;
          body = { message:'Tarifario sintético no disponible.' };
        } else body = [{ id:'plan-' + org, name:'Plan de ' + org, status:'ACTIVO' }];
      } else if (url.pathname.endsWith('/memberships/payment-methods')) body = ['EFECTIVO'];
      else if (url.pathname.endsWith('/data-import/scopes')) body = {
        scopes: ['SEDE', 'GLOBAL_MULTIEMPRESA'], defaultScope: 'SEDE', companies: [companyA, companyB].map((id, index) => ({ organizationId: id, code: `company-${index}`, name: `Empresa ${index ? 'B' : 'A'} QA`, branches: branches.filter(branch => branch.organizationId === id).map(branch => ({ branchId: branch.id, name: branch.name, code: branch.id })) })),
      };
      else if (url.pathname.endsWith('/data-import/preview')) body = { readyForImport: true, previewHash: 'qa-preview-' + org + ':' + branch, totalRecords: 1, invalidRecords: 0, sheetSummaries: [], batches: [], sampleRowsBySheet: {} };
      else if (url.pathname.endsWith('/data-import/confirm')) body = { status: 'COMPLETED', totalInserted: 1, totalSkipped: 0, totalErrors: 0, batches: [] };
      else if (url.pathname.endsWith('/data-import/templates/empty')) {
        await route.fulfill({ status:200, contentType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', body:'synthetic-xlsx' });
        return;
      }
      else if (url.pathname.endsWith('/data-import/history')) body = [{ id: 'batch-qa', filename: 'batch-qa.xlsx', status: 'SUCCESS_WITH_PENDING' }];
      else if (url.pathname.endsWith('/data-import/history/batch-qa')) body = { resumable: true, batches: [pendingCompany] };
      else if (url.pathname.endsWith('/data-export/staff')) {
        body = { scope:entry.query.scope, page:0, size:100, totalElements:1, totalPages:1, hasNext:false, capped:false,
          items:[{ firstName:'Operador QA', lastName:'Sede B', status:'ACTIVO', roles:['GERENTE_SEDE'], organizationName:'Empresa B QA', branchName:'Centro B QA' }] };
      } else if (url.pathname.endsWith('/data-export/assets')) {
        body = { scope:entry.query.scope, page:0, size:100, totalElements:1, totalPages:1, hasNext:false, capped:false,
          items:[{ assetCode:'ACT-QA', name:'Banco de prueba', operationalStatus:'OPERATIVO', organizationName:'Empresa B QA', branchName:'Centro B QA' }] };
      } else if (url.pathname.endsWith('/data-export/kardex')) {
        body = { scope:entry.query.scope, page:0, size:100, totalElements:1, totalPages:1, hasNext:false, capped:false,
          items:[{ name:'Producto Kardex QA', movementType:'SALIDA', quantityDelta:-2, stockAfter:0, createdAtUtc:'2026-12-04T14:00:00Z', branchName:'Centro B QA' }] };
      } else if (url.pathname.endsWith('/data-export/inventory')) {
        body = { scope:entry.query.scope, page:0, size:100, totalElements:1, totalPages:1, hasNext:false, capped:false,
          items:[{ name:'Barra de prueba', stockAvailable:12, minStockThreshold:2, organizationName:'Empresa B QA', branchName:'Centro B QA' }] };
      } else if (url.pathname.endsWith('/data-export/members')) {
        const pageIndex = Number(entry.query.page);
        body = { scope:entry.query.scope, page:pageIndex, size:100, totalElements:101, totalPages:2, hasNext:pageIndex===0, capped:false,
          items:[{ memberCode:`SOCIO-${pageIndex+1}`, firstName:'Socio', lastName:'Sintético', status:'ACTIVO', organizationCode:'company-b', organizationName:'Empresa B QA', branchCode:'centro-b', branchName:'Centro B QA' }] };
      }
      else if (url.pathname.endsWith('/platform/company-requests')) body = [caseFixture,
        { ...caseFixture, id: 'wrong-qa', contactEmail: 'other@example.test', businessName: 'Otro contacto QA' },
        { ...caseFixture, id: 'legacy-qa', contactAuthorized: false, businessName: 'Contacto sin autorizar QA' }];
      else if (url.pathname === importLinkPath) {
        if (entry.method === 'POST') {
          assert.deepEqual(request.postDataJSON(), { companyRequestId: 'request-qa' });
          linkStatus = 'WAITING_ACTIVATION';
        }
        body = { companyRequestId: linkStatus === 'UNLINKED' ? null : 'request-qa', status: linkStatus,
          companyCode: 'company-qa', batchId: 'batch-qa', ruc: caseFixture.ruc, contactEmail: caseFixture.contactEmail, busy: false };
      }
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

      for (const failureStatus of [403, 500]) {
        orderMode = 'error' + failureStatus;
        await page.getByRole('button', { name: 'Actualizar', exact: true }).click();
        const errorNotice = page.getByText(`Bandeja de pedidos: QA consulta no disponible ${failureStatus}.`, { exact: true });
        await errorNotice.waitFor();
        assert.equal(await page.getByText('No hay pedidos en la bandeja seleccionada.', { exact: true }).count(), 0, 'A failed query must not claim there are no orders');
        assert.equal(await page.getByText(/No hay resultados en/).count(), 0);
        assert.equal(await page.getByRole('button', { name: 'Ver historial completo', exact: true }).count(), 0);
        const retry = page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1/admin/orders' && response.status() === failureStatus);
        await page.getByRole('button', { name: 'Reintentar bandeja', exact: true }).click();
        await retry;
        await errorNotice.waitFor();
        assert.equal(await page.getByText('No hay pedidos en la bandeja seleccionada.', { exact: true }).count(), 0);
      }
      await capture(page, `orders-error-${width}`);
      orderMode = 'empty';
      await page.getByRole('button', { name: 'Reintentar bandeja', exact: true }).click();
      await page.getByText('No hay resultados en «Efectivo pendiente» para la empresa y sede seleccionadas.', { exact: true }).waitFor();
      const historyAction = page.getByRole('button', { name: 'Ver historial completo', exact: true });
      await historyAction.scrollIntoViewIfNeeded();
      assert.ok(await historyAction.evaluate(button => {
        const rect = button.getBoundingClientRect();
        return [rect.left + 4, rect.right - 4].every(x => button.contains(document.elementFromPoint(x, rect.top + rect.height / 2)));
      }), 'The history action must not be covered by the privacy control or another overlay');
      assert.equal(await page.getByRole('tab', { name: 'Efectivo pendiente', exact: true }).getAttribute('aria-selected'), 'true');
      await capture(page, `orders-empty-${width}`);
      await page.getByRole('button', { name: 'Ver historial completo', exact: true }).click();
      await page.getByRole('cell', { name: 'DIGITAL-1', exact: true }).waitFor();
      assert.equal(await page.getByRole('cell', { name: 'EXPIRADO', exact: true }).count(), 3);
      assert.equal(await page.getByRole('cell', { name: 'TARJETA_PASARELA', exact: true }).count(), 3);
      assert.ok(calls.some(call => call.path === '/api/v1/admin/orders' && call.query.organizationId === companyB && call.query.branchId === branchB && !call.query.status));
      assert.ok(calls.filter(call => call.path.startsWith('/api/v1/admin/orders')).every(call => call.method === 'GET'), 'Changing the view must not mutate financial state');
      await capture(page, `orders-history-${width}`);

      await page.getByRole('button', { name: 'Volver a módulos', exact: true }).click();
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

      await page.getByRole('button', { name: 'Volver a módulos', exact: true }).click();
      await page.getByRole('button', { name: 'Abrir espacio Importación masiva', exact: true }).click();
      await page.getByRole('heading', { name: 'Ámbito de importación', exact: true }).waitFor();
      for (const [label, dataset] of [['Personal', 'PERSONAL'], ['Inventario inicial', 'INVENTARIO']]) {
        await select(page, 'Datos de la plantilla', label);
        const templateDownload = page.waitForEvent('download');
        await page.getByRole('button', { name:'Descargar plantilla', exact:true }).click();
        assert.equal((await templateDownload).suggestedFilename(), `GYMVIP_SEDE_${dataset}_empty.xlsx`);
        assert.ok(calls.some(call => call.path.endsWith('/templates/empty') && call.query.dataset === dataset && call.query.branchId === branchB));
      }
      await page.locator('input[type="file"]').setInputFiles({ name: 'qa.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('synthetic-mocked-xlsx') });
      await page.getByRole('button', { name: 'Validar archivo', exact: true }).click();
      await page.getByRole('checkbox', { name: 'Revisé el ámbito y las filas incluidas.', exact: true }).check();
      await page.getByRole('button', { name: 'Confirmar importación', exact: true }).click();
      await page.getByRole('heading', { name: 'Resultado del lote', exact: true }).waitFor();
      for (const suffix of ['/preview', '/confirm']) assert.ok(calls.some(call => call.path === '/api/v1/data-import' + suffix && call.query.scope === 'SEDE' && call.query.organizationId === companyB && call.query.branchId === branchB));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.deepEqual(errors, []);
      await capture(page, `import-${width}`);

      await page.getByRole('tab', { name:'Exportar datos', exact:true }).click();
      await page.getByRole('rowheader', { name:'SOCIO-1', exact:true }).waitFor();
      const firstExport = calls.find(call => call.path.endsWith('/data-export/members'));
      assert.deepEqual(firstExport.query, { scope:'SEDE', organizationId:companyB, branchId:branchB, page:'0', size:'100' });
      await page.getByRole('button', { name:'Siguiente', exact:true }).click();
      await page.getByRole('rowheader', { name:'SOCIO-2', exact:true }).waitFor();
      const downloaded = page.waitForEvent('download');
      await page.getByRole('button', { name:'Descargar página CSV', exact:true }).click();
      assert.equal((await downloaded).suggestedFilename(), 'GYMVIP_MIEMBROS_SEDE_2.csv');
      await select(page,'Datos a exportar','Personal');
      await page.getByRole('rowheader',{name:'Operador QA',exact:true}).waitFor();
      await select(page,'Datos a exportar','Inventario');
      await page.getByRole('rowheader',{name:'Barra de prueba',exact:true}).waitFor();
      await select(page,'Datos a exportar','Activos fijos');
      await page.getByRole('rowheader',{name:'ACT-QA',exact:true}).waitFor();
      const assetDownload = page.waitForEvent('download');
      await page.getByRole('button', { name:'Descargar página CSV', exact:true }).click();
      assert.equal((await assetDownload).suggestedFilename(), 'GYMVIP_ACTIVOS_SEDE_1.csv');
      await select(page,'Datos a exportar','Kardex');
      await page.getByRole('rowheader',{name:'Producto Kardex QA',exact:true}).waitFor();
      const ledgerDownload = page.waitForEvent('download');
      await page.getByRole('button', { name:'Descargar página CSV', exact:true }).click();
      const ledgerFile = await ledgerDownload;
      assert.equal(ledgerFile.suggestedFilename(), 'GYMVIP_KARDEX_SEDE_1.csv');
      const ledgerCsv = await readFile(await ledgerFile.path(), 'utf8');
      assert.ok(ledgerCsv.includes('"Producto Kardex QA","SALIDA",-2,0,'));
      assert.ok(ledgerCsv.includes('"Centro B QA"'));
      for (const dataset of ['staff','inventory','assets','kardex']) {
        const call = calls.find(call => call.path.endsWith(`/data-export/${dataset}`));
        assert.deepEqual(call.query, { scope:'SEDE', organizationId:companyB, branchId:branchB, page:'0', size:'100' });
      }
      await capture(page, `export-${width}`);

      await page.getByRole('tab', { name: 'Historial', exact: true }).click();
      await page.getByRole('button', { name: 'Ver lote batch-qa.xlsx', exact: true }).click();
      await page.getByRole('button', { name: 'Continuar lote', exact: true }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Afiliación de company-qa', exact: true }).count(), 0);
      await select(page, 'Alcance', 'Global multiempresa');
      await page.getByRole('tab', { name: 'Historial', exact: true }).click();
      await page.getByRole('button', { name: 'Ver lote batch-qa.xlsx', exact: true }).click();
      await page.getByRole('button', { name: 'Afiliación de company-qa', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Afiliación del lote', exact: true });
      await dialog.getByRole('combobox', { name: 'Afiliación aprobada', exact: true }).click();
      assert.equal(await page.getByRole('option', { name: /Otro contacto QA/ }).count(), 0);
      assert.equal(await page.getByRole('option', { name: /Contacto sin autorizar QA/ }).count(), 0);
      await page.getByRole('option', { name: 'Empresa aprobada QA · GYM-CASE-QA', exact: true }).click();
      await dialog.getByRole('button', { name: 'Asociar afiliación', exact: true }).click();
      await dialog.getByText(/Afiliación asociada/).waitFor();
      linkStatus = 'READY';
      await dialog.getByRole('button', { name: 'Actualizar estado', exact: true }).click();
      await dialog.getByText(/La empresa está activa/).waitFor();
      assert.equal(calls.filter(call => call.path === importLinkPath && call.method === 'POST').length, 1);
      await capture(page, `import-link-${width}`);
      await dialog.getByRole('button', { name: 'Cerrar', exact: true }).click();

      const planStart = calls.length;
      await page.goto(base + '/cobros', { waitUntil:'domcontentloaded' });
      await select(page, 'Empresa de trabajo', 'Empresa B QA');
      await page.getByText('No se pudo cargar el catálogo de planes de esta empresa.', { exact:true }).waitFor();
      assert.equal(await page.getByText('No se pudieron consultar los medios de cobro de este ámbito.', { exact:true }).count(), 0);
      await page.getByRole('heading', { name:'Identificar al Miembro', exact:true }).waitFor();
      assert.ok(calls.some(call => call.path === '/api/v1/plans' && call.query.organizationId === companyB));
      const retryStart = calls.length;
      rejectPlans = false;
      const recovered = page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1/plans' && response.ok());
      await page.getByRole('button', { name:'Reintentar catálogo y cobros', exact:true }).click();
      await recovered;
      await page.getByRole('heading', { name:'Identificar al Miembro', exact:true }).waitFor();
      assert.equal(await page.getByText('No se pudo cargar el catálogo de planes de esta empresa.', { exact:true }).count(), 0);
      const planRequests = calls.slice(planStart).filter(call => call.path === '/api/v1/plans');
      assert.ok(planRequests.length >= 2);
      assert.equal(calls.slice(retryStart).filter(call => call.path === '/api/v1/plans').length, 1);
      assert.ok(planRequests.every(call => call.query.organizationId === companyB && !call.query.branchId));
      await page.getByRole('rowheader', { name:/Socio Traslado QA/ }).waitFor();
      await page.getByRole('button', { name:'Aprobar', exact:true }).click();
      const transferDialog = page.getByRole('dialog', { name:'Aprobar traslado', exact:true });
      await transferDialog.waitFor();
      assert.ok(await transferDialog.getByRole('button', { name:'Confirmar decisión' }).isDisabled());
      await transferDialog.getByRole('textbox', { name:'Motivo de la decisión' }).fill('Solicitud revisada');
      await transferDialog.getByRole('button', { name:'Cancelar', exact:true }).click();
      assert.equal(calls.filter(call => call.path.endsWith('/transfer-qa/decision')).length, 0);
      await page.getByRole('button', { name:'Aprobar', exact:true }).click();
      await transferDialog.getByRole('textbox', { name:'Motivo de la decisión' }).fill('Solicitud revisada');
      await transferDialog.getByRole('button', { name:'Confirmar decisión' }).click();
      await transferDialog.waitFor({ state:'hidden' });
      await page.getByRole('cell', { name:'Aprobada', exact:true }).waitFor();
      const transferCall = calls.find(call => call.path.endsWith('/transfer-qa/decision'));
      assert.equal(transferCall.query.organizationId, companyB);
      assert.equal(calls.filter(call => call.path.endsWith('/transfer-qa/decision')).length, 1);
      await capture(page, 'transfer-' + width);
      await page.goto(base + '/plataforma/licencias', { waitUntil:'domcontentloaded' });
      await page.getByRole('heading',{name:'Licencias SaaS y comisiones',exact:true}).waitFor();
      await page.getByRole('heading',{name:'Licencias por empresa',exact:true}).waitFor();
      assert.equal(await page.getByRole('heading',{name:/^Plan (STARTER|PRO|ENTERPRISE)$/}).count(), 3);
      const spacing = await page.evaluate(() => {
        const rules = document.querySelector('#commission-rules-title').closest('section').getBoundingClientRect();
        const ledger = document.querySelector('#commission-ledger-title').closest('section').getBoundingClientRect();
        return { gap:ledger.top - rules.bottom, withinViewport:document.documentElement.scrollWidth <= innerWidth + 1 };
      });
      assert.ok(spacing.gap >= 16 && spacing.withinViewport, JSON.stringify(spacing));
      await capture(page, `licenses-${width}`);

      await page.goto(base + '/empresas', { waitUntil:'domcontentloaded' });
      const companySearch = page.getByRole('textbox',{name:'Buscar empresa o RUC',exact:true});
      await companySearch.fill('2099900001111111111');
      assert.equal(await companySearch.inputValue(),'20999000011');
      await page.getByRole('button',{name:'Abrir empresa Empresa A QA',exact:true}).waitFor();
      await companySearch.fill('Empresa B QA');
      assert.equal(await companySearch.inputValue(),'Empresa B QA');
      await page.getByRole('button',{name:'Abrir empresa Empresa B QA',exact:true}).waitFor();
      assert.equal(await page.getByRole('button',{name:'Abrir empresa Empresa A QA',exact:true}).count(),0);
      assert.deepEqual(errors, []);
      results.push({ width, passed: true, mockedApi: true, scopedOrdersStock: true, lateResponsesDiscarded: true, registrationContext: true, importPreviewConfirmContext: true, scopedMemberExport:true, globalImportCompanyLink: true, failedOrdersNotEmpty: true, emptyQueueLinksToFullHistory: true, scopedMembershipPlansRetry: true, licenseSpacing:true, companySearch:true });
    } finally { releaseHeld?.(); await context.close(); }
  }
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results));
} finally { await browser.close(); }
