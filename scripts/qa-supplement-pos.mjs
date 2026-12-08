import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:5178';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'POS QA requires a loopback preview');
const output = 'node_modules/.cache/gymvip-qa/pos';
await mkdir(output, { recursive: true });
const company = '11111111-1111-4111-8111-111111111111';
const branch = '22222222-2222-4222-8222-111111111111';
const id = (prefix, index) => `${prefix}-${String(index).padStart(12, '0')}`;
const members = Array.from({ length: 21 }, (_, index) => ({ id: id('33333333-3333-4333-8333', index + 1), firstName: 'Socio de Prueba', lastName: String(index + 1), fullName: index === 20 ? 'Socio de Prueba para Venta de Mostrador' : `Socio de Prueba ${String(index + 1).padStart(2, '0')}`, memberCode: `QA-${index + 1}`, status: 'ACTIVO' }));
const products = Array.from({ length: 21 }, (_, index) => ({ id: id('55555555-5555-4555-8555', index + 1), name: index === 20 ? 'Proteína de Prueba con presentación de dos kilogramos' : `Suplemento de Prueba ${String(index + 1).padStart(2, '0')}`, brand: 'Marca sintética QA', presentation: 'Bolsa', category: 'PROTEINA', netContent: '2 kg', pricePen: 14, stock: 5, availability: 'DISPONIBLE', published: true, version: 1, images: [] }));
const targetMember = members.at(-1), targetProduct = products.at(-1);
const pageOf = (rows, url) => {
  const filtered = rows.filter(row => (row.fullName || row.name).toLowerCase().includes((url.searchParams.get('query') || '').toLowerCase()));
  const page = Number(url.searchParams.get('page') || 0), size = Number(url.searchParams.get('size') || 20);
  return { content: filtered.slice(page * size, (page + 1) * size), totalElements: filtered.length, totalPages: Math.ceil(filtered.length / size), number: page, size };
};
const capture = async (page, name) => {
  await page.evaluate(() => Promise.all(document.getAnimations().filter(animation => animation.effect?.getTiming().iterations !== Infinity).map(animation => animation.finished.catch(() => {}))));
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: true });
};
const pendingFromTab = page => page.evaluate(() => Object.keys(sessionStorage).filter(key => key.startsWith('gymvip_pos:')).map(key => JSON.parse(sessionStorage.getItem(key))));
const results = [];
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });

async function fixture(width, role, { cashOpen = true } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 1050 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const user = { id: id('77777777-7777-4777-8777', role === 'CAJERO' ? 1 : role === 'RECEPCION' ? 2 : 3), email: 'synthetic-pos@example.test', roles: [role], mfaEnabled: true, organizationId: company, organizationName: 'Empresa de Prueba', branchId: branch, primaryBranchId: branch, branchName: 'Sede de Prueba' };
  const calls = [], posts = [], errors = [];
  let mode = 'unknown', created = null;
  page.on('pageerror', error => errors.push(error.message));
  await context.addInitScript(user => localStorage.setItem('gymvip_session', JSON.stringify({ token: 'synthetic-pos-session', user, lastActivity: Date.now() })), user);
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.fallback() : route.abort());
  await page.route('**/api/v1/**', async route => {
    const request = route.request(), url = new URL(request.url());
    const call = { path: url.pathname, method: request.method(), query: Object.fromEntries(url.searchParams) };
    calls.push(call);
    let status = 200, body = [];
    if (url.pathname.endsWith('/auth/me')) body = user;
    else if (url.pathname.endsWith('/preferences')) body = {};
    else if (url.pathname.endsWith('/platform/licenses')) body = [{ id: company, organizationId: company, organizationName: 'Empresa de Prueba', status: 'ACTIVA', planCode: 'PRO', taxId: '20999000011' }];
    else if (url.pathname.endsWith('/branches')) body = [{ id: branch, organizationId: company, name: 'Sede de Prueba', status: 'ACTIVO' }];
    else if (url.pathname === '/api/v1/finance/cash-registers') {
      assert.equal(request.method(), 'GET');
      assert.equal(call.query.organizationId, company); assert.equal(call.query.branchId, branch);
      body = {
        items: [{ id: id('99999999-9999-4999-8999', 1), branchId: branch, code: 'CAJA-QA-POS',
          environment: 'SANDBOX', status: cashOpen ? 'ABIERTA' : 'CERRADA', revision: cashOpen ? 0 : 1,
          openedAt: '2026-12-01T08:00:00Z', openingPen: 200, expectedCashPen: 200,
          declaredCashPen: cashOpen ? null : 200, closedAt: cashOpen ? null : '2026-12-01T18:00:00Z' }],
        capabilities: { sandboxEnabled: true, canOperate: true, canReverse: false, canExport: false },
      };
    } else if (url.pathname === '/api/v1/clients') {
      assert.equal(call.query.organizationId, company); assert.equal(call.query.branchId, branch);
      body = pageOf(members, url);
    } else if (url.pathname === '/api/v1/catalog/supplements') {
      assert.equal(call.query.organizationId, company); assert.equal(call.query.branchId, branch);
      assert.equal(call.query.published, 'true'); assert.equal(call.query.availability, 'DISPONIBLE');
      body = pageOf(products, url);
    } else if (url.pathname === '/api/v1/admin/orders/pos') {
      assert.equal(request.method(), 'POST');
      assert.equal(call.query.organizationId, company); assert.equal(call.query.branchId, branch);
      const command = request.postDataJSON();
      assert.match(command.requestId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
      assert.deepEqual(Object.keys(command).sort(), ['clientId', 'customerNotes', 'items', 'requestId']);
      assert.deepEqual(command.items, [{ supplementId: targetProduct.id, quantity: 2 }]);
      assert.equal(command.clientId, targetMember.id);
      posts.push(command);
      if (mode === 'unknown') { status = 500; body = { message: 'Resultado sintético no confirmado' }; }
      else {
        created = { id: id('88888888-8888-4888-8888', 1), orderNumber: 'ORD-QA-POS-0001', clientId: targetMember.id, clientName: targetMember.fullName, orderStatus: 'PENDIENTE_PAGO', paymentStatus: 'PENDIENTE', fulfillmentStatus: 'PENDIENTE', paymentMethod: 'EFECTIVO_MOSTRADOR', paymentEnvironment: 'SANDBOX', subtotalPen: 28, discountPen: 0, totalPen: 28, stockReserved: true, hasPickupToken: false, financialReviewRequired: false, items: [{ id: 'line-qa', supplementId: targetProduct.id, productName: targetProduct.name, productPresentation: 'Bolsa', quantity: 2, unitRegularPricePen: 14, unitFinalPricePen: 14, lineTotalPen: 28 }] };
        body = mode === 'mismatch' ? { ...created, clientId: id('33333333-3333-4333-8333', 99) } : created;
      }
    } else if (url.pathname === '/api/v1/admin/orders') body = { content: created ? [created] : [] };
    try { await route.fulfill({ status, json: body }); } catch (error) { if (!request.failure()) throw error; }
  });
  async function openPage() {
    await page.goto(base + '/pedidos-suplementos', { waitUntil: 'domcontentloaded', timeout: 90000 });
    const privacy = page.getByRole('button', { name: 'Rechazar opcionales', exact: true });
    if (await privacy.count()) await privacy.click();
    await page.getByRole('button', { name: 'Venta de mostrador', exact: true }).waitFor();
  }
  async function fillSale() {
    const dialog = page.getByRole('dialog', { name: 'Venta de mostrador · prueba', exact: true });
    const memberBox = dialog.getByRole('heading', { name: 'Socio', exact: true }).locator('..');
    const productBox = dialog.getByRole('heading', { name: 'Productos', exact: true }).locator('..');
    await memberBox.getByRole('textbox', { name: 'Buscar socio', exact: true }).fill('Prueba');
    await memberBox.getByRole('button', { name: 'Buscar', exact: true }).click();
    await memberBox.getByText('Socio de Prueba 01', { exact: true }).waitFor();
    await memberBox.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await memberBox.getByText(targetMember.fullName, { exact: true }).click();
    await productBox.getByRole('textbox', { name: 'Buscar producto', exact: true }).fill('Prueba');
    await productBox.getByRole('button', { name: 'Buscar', exact: true }).click();
    await productBox.getByText('Suplemento de Prueba 01', { exact: true }).waitFor();
    await productBox.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await productBox.getByText(targetProduct.name, { exact: true }).click();
    await dialog.getByRole('spinbutton', { name: `Cantidad de ${targetProduct.name}`, exact: true }).fill('2');
    await dialog.getByRole('textbox', { name: 'Notas del pedido (opcional)', exact: true }).fill('Prueba sintética de recuperación del mismo pedido.');
    assert.ok(calls.some(call => call.path === '/api/v1/clients' && call.query.page === '1'));
    assert.ok(calls.some(call => call.path === '/api/v1/catalog/supplements' && call.query.page === '1'));
    return dialog;
  }
  return { context, page, calls, posts, errors, openPage, fillSale, setMode: value => { mode = value; } };
}

try {
  for (const width of [390, 1440]) {
    for (const role of ['CAJERO', 'RECEPCION']) {
      const test = await fixture(width, role);
      const { context, page, calls, posts, errors } = test;
      try {
        await test.openPage();
        assert.equal(calls.filter(call => call.path === '/api/v1/finance/cash-registers').length, 0, 'Closed POS dialog must not query cash');
        await page.getByRole('button', { name: 'Venta de mostrador', exact: true }).click();
        let dialog = page.getByRole('dialog', { name: 'Venta de mostrador · prueba', exact: true });
        await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' }); assert.equal(posts.length, 0);
        await page.getByRole('button', { name: 'Venta de mostrador', exact: true }).click();
        dialog = await test.fillSale();
        await capture(page, `${role.toLowerCase()}-${width}-cart`);
        await dialog.getByRole('button', { name: 'Crear pedido pendiente', exact: true }).click();
        await dialog.getByText(/No se confirmó el resultado/).waitFor();
        assert.equal(posts.length, 1);
        const original = structuredClone(posts[0]);
        assert.ok(await dialog.getByRole('spinbutton').isDisabled());
        assert.deepEqual((await pendingFromTab(page)).map(value => value.command.payload), [original]);
        await dialog.getByRole('button', { name: 'Cerrar y conservar solicitud', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' }); assert.equal(posts.length, 1);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.getByRole('button', { name: 'Venta de mostrador', exact: true }).click();
        dialog = page.getByRole('dialog', { name: 'Venta de mostrador · prueba', exact: true });
        const recover = dialog.getByRole('button', { name: 'Recuperar el mismo pedido', exact: true });
        await recover.waitFor();
        assert.ok(await dialog.getByRole('textbox', { name: 'Buscar socio', exact: true }).isDisabled());
        assert.ok(await dialog.getByRole('spinbutton').isDisabled());
        assert.deepEqual((await pendingFromTab(page)).map(value => value.command.payload), [original]);
        await recover.scrollIntoViewIfNeeded(); await recover.focus();
        assert.ok(await recover.evaluate(button => {
          const r = button.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && button.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        }), 'Recovery must be visible, focused and unobscured');
        assert.ok(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth + 1), 'The dialog must not overflow horizontally');
        await capture(page, `${role.toLowerCase()}-${width}-reload-pending`);
        test.setMode('success'); await recover.click();
        await dialog.waitFor({ state: 'hidden' });
        await page.getByRole('cell', { name: 'ORD-QA-POS-0001', exact: true }).waitFor();
        assert.equal(posts.length, 2); assert.deepEqual(posts[1], original);
        assert.equal((await pendingFromTab(page)).length, 0);
        assert.equal(calls.filter(call => call.method === 'POST' && /approve-payment|ready-for-pickup|\/deliver$/.test(call.path)).length, 0, 'POS must not confirm payment or delivery');
        await capture(page, `${role.toLowerCase()}-${width}-pending-order`);
        let mismatchRejected = null;
        if (role === 'RECEPCION' && width === 390) {
          await page.getByRole('button', { name: 'Venta de mostrador', exact: true }).click();
          dialog = await test.fillSale(); test.setMode('mismatch');
          await dialog.getByRole('button', { name: 'Crear pedido pendiente', exact: true }).click();
          await dialog.getByText(/No se confirmó el resultado/).waitFor();
          const mismatchedAttempt = structuredClone(posts.at(-1));
          assert.ok(await dialog.getByRole('spinbutton').isDisabled());
          test.setMode('success'); await dialog.getByRole('button', { name: 'Recuperar el mismo pedido', exact: true }).click();
          await dialog.waitFor({ state: 'hidden' }); assert.deepEqual(posts.at(-1), mismatchedAttempt);
          mismatchRejected = true;
        }
        assert.deepEqual(errors, []);
        results.push({ width, role, passed: true, mockedApi: true, scopedPaginatedSearch: true, cancelDoesNotPost: true, reloadPreservesCommand: true, manualRetrySameRequest: true, pendingCashNotConfirmed: true, recoveryVisibleAndFocused: true, mismatchRejected });
      } catch (error) { await capture(page, `${role.toLowerCase()}-${width}-failure`).catch(() => {}); throw error; }
      finally { await context.close(); }

      const closed = await fixture(width, role, { cashOpen: false });
      try {
        await closed.openPage();
        assert.equal(closed.calls.filter(call => call.path === '/api/v1/finance/cash-registers').length, 0, 'Closed POS dialog must not query cash');
        await closed.page.getByRole('button', { name: 'Venta de mostrador', exact: true }).click();
        const dialog = closed.page.getByRole('dialog', { name: 'Venta de mostrador · prueba', exact: true });
        await dialog.getByText('No hay una caja de prueba abierta.', { exact: false }).waitFor();
        assert.ok(closed.calls.some(call => call.path === '/api/v1/finance/cash-registers' && call.method === 'GET'));
        assert.ok(await dialog.getByRole('textbox', { name: 'Buscar socio', exact: true }).isDisabled());
        assert.ok(await dialog.getByRole('textbox', { name: 'Buscar producto', exact: true }).isDisabled());
        assert.ok(await dialog.getByRole('button', { name: 'Crear pedido pendiente', exact: true }).isDisabled());
        await capture(closed.page, `${role.toLowerCase()}-${width}-closed-cash`);
        await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' });
        assert.equal(closed.posts.length, 0);
        assert.equal(closed.calls.filter(call => call.method === 'POST').length, 0, 'Closed cash must not send any mutation');
        assert.equal((await pendingFromTab(closed.page)).length, 0);
        assert.deepEqual(closed.errors, []);
        results.push({ width, role, passed: true, mockedApi: true, cashClosed: true, controlsDisabled: true, noMutations: true });
      } finally { await closed.context.close(); }
    }
    const test = await fixture(width, 'SUPER_ADMIN');
    try {
      await test.page.goto(base + '/pedidos-suplementos', { waitUntil: 'domcontentloaded', timeout: 90000 });
      const privacy = test.page.getByRole('button', { name: 'Rechazar opcionales', exact: true });
      if (await privacy.count()) await privacy.click();
      const choose = async (label, name) => {
        const select = test.page.getByRole('combobox', { name: label, exact: true });
        await select.click(); await test.page.getByRole('option', { name, exact: true }).click();
      };
      await choose('Empresa de trabajo', 'Empresa de Prueba');
      await choose('Sede de trabajo', 'Sede de Prueba');
      await test.page.getByRole('button', { name: 'Actualizar', exact: true }).waitFor();
      assert.equal(await test.page.getByRole('button', { name: 'Venta de mostrador', exact: true }).count(), 0);
      assert.equal(test.posts.length, 0);
      results.push({ width, role: 'SUPER_ADMIN', passed: true, counterActionHiddenAfterCompanySelection: true });
    } finally { await test.context.close(); }
  }
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results));
} finally { await browser.close(); }
