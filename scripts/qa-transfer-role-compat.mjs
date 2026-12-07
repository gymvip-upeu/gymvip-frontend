import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:5178';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const output = 'node_modules/.cache/gymvip-qa/transfer-role-compat';
await mkdir(output, { recursive: true });
const company = '11111111-1111-4111-8111-111111111111';
const branch = '22222222-2222-4222-8222-111111111111';
const plan = { id: '44444444-4444-4444-8444-111111111111', name: 'Plan de Prueba', pricePen: 100, durationDays: 30, status: 'ACTIVO', benefits: 'Beneficios sintéticos', conditions: 'Condiciones de prueba' };
const permissions = ['memberships.renew', 'memberships.read', 'plans.manage', 'plans.read', 'members.read', 'payments.read', 'payments.create', 'branches.read', 'preferences.manage'];
const cases = [{ role: 'ADMIN_EMPRESA', apiPermissions: true }, { role: 'GERENTE_GENERAL', apiPermissions: false }, { role: 'ADMIN', apiPermissions: true }, { role: 'GERENTE', apiPermissions: false }];
const results = [];
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
const capture = async (page, name) => {
  await page.evaluate(() => Promise.all(document.getAnimations().filter(animation => animation.effect?.getTiming().iterations !== Infinity).map(animation => animation.finished.catch(() => {}))));
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: true });
};
async function fixture(role, apiPermissions, width) {
  const context = await browser.newContext({ viewport: { width, height: 1050 }, reducedMotion: 'reduce' });
  const page = await context.newPage(); page.setDefaultTimeout(20000);
  const user = { id: '77777777-7777-4777-8777-111111111111', email: 'role-compat@example.test', roles: [role], mfaEnabled: true, organizationId: company, organizationName: 'Empresa de Prueba', branchId: branch, primaryBranchId: branch, branchName: 'Sede de Prueba', ...(apiPermissions ? { permissions } : {}) };
  const calls = [], errors = []; let incomplete = false, policy = { allowed: false, revision: 0 };
  page.on('pageerror', error => errors.push(error.message));
  await context.addInitScript(user => localStorage.setItem('gymvip_session', JSON.stringify({ token: 'synthetic-role-compat-session', user, lastActivity: Date.now() })), user);
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.fallback() : route.abort());
  await page.route('**/api/v1/**', async route => {
    const request = route.request(), url = new URL(request.url());
    calls.push({ path: url.pathname, method: request.method(), query: Object.fromEntries(url.searchParams), ...(request.method() === 'PATCH' ? { body: request.postDataJSON() } : {}) });
    let body = [];
    if (url.pathname.endsWith('/auth/me')) body = user;
    else if (url.pathname.endsWith('/preferences')) body = {};
    else if (url.pathname.endsWith('/branches')) body = [{ id: branch, organizationId: company, name: 'Sede de Prueba', status: 'ACTIVO' }];
    else if (url.pathname === '/api/v1/membership-transfers') {
      assert.equal(url.searchParams.get('organizationId'), company);
      body = [{ id: 'transfer-qa', organizationId: company, memberName: 'Socio de Prueba', planName: plan.name, originBranchName: 'Sede de Prueba', destinationBranchName: 'Destino de Prueba', status: 'PENDIENTE' }];
    } else if (url.pathname === '/api/v1/plans') {
      assert.equal(url.searchParams.get('organizationId'), company); body = [plan];
    } else if (url.pathname.endsWith('/transfer-policy')) {
      assert.equal(url.searchParams.get('organizationId'), company);
      if (request.method() === 'PATCH') {
        const command = request.postDataJSON(); assert.equal(command.expectedRevision, policy.revision);
        policy = { allowed: command.allowed, revision: policy.revision + 1 };
        body = incomplete ? { allowed: command.allowed } : policy;
      } else body = policy;
    } else if (url.pathname.endsWith('/memberships/payment-methods')) body = ['EFECTIVO'];
    else if (url.pathname === '/api/v1/clients') body = { content: [], totalElements: 0, totalPages: 0 };
    try { await route.fulfill({ status: 200, json: body }); } catch (error) { if (!request.failure()) throw error; }
  });
  async function visit(path) {
    await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 90000 });
    const privacy = page.getByRole('button', { name: 'Rechazar opcionales', exact: true });
    if (await privacy.count()) await privacy.click();
  }
  return { context, page, calls, errors, visit, incomplete: () => { incomplete = true; } };
}
try {
  for (const { role, apiPermissions } of cases) {
    for (const width of [1440, 390]) {
      const test = await fixture(role, apiPermissions, width);
      try {
        await test.visit('/cobros');
        await test.page.getByRole('heading', { name: 'Traslados de membresía', exact: true }).waitFor();
        await test.page.getByRole('rowheader', { name: /Socio de Prueba/ }).waitFor();
        assert.equal(test.calls.some(call => call.path === '/api/v1/platform/licenses'), false, 'A corporate account must not bootstrap the SaaS company selector');
        await capture(test.page, `${role.toLowerCase()}-${width}-transfers`);
        await test.visit('/planes');
        await test.page.getByRole('button', { name: 'Traslados', exact: true }).first().click();
        const dialog = test.page.getByRole('dialog', { name: 'Política de traslado', exact: true });
        const toggle = dialog.getByLabel('Permitir solicitudes de traslado');
        await toggle.waitFor(); await toggle.check();
        await dialog.getByRole('textbox', { name: 'Motivo del cambio', exact: true }).fill('Política sintética revisada.');
        await capture(test.page, `${role.toLowerCase()}-${width}-policy`);
        await dialog.getByRole('button', { name: 'Guardar política', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' });
        const writes = test.calls.filter(call => call.path.endsWith('/transfer-policy') && call.method === 'PATCH');
        assert.equal(writes.length, 1);
        assert.deepEqual(writes[0].body, { allowed: true, expectedRevision: 0, reason: 'Política sintética revisada.' });
        assert.deepEqual(test.errors, []);
        const result = { role, width, apiPermissions, passed: true, transferPanelVisible: true, scopedPolicyReadWrite: true };
        results.push(result); console.log(JSON.stringify(result));
      } catch (error) { await capture(test.page, `${role.toLowerCase()}-${width}-failure`).catch(() => {}); throw error; }
      finally { await test.context.close(); }
    }
  }
  const test = await fixture('ADMIN_EMPRESA', true, 390);
  try {
    test.incomplete(); await test.visit('/planes');
    await test.page.getByRole('button', { name: 'Traslados', exact: true }).first().click();
    const dialog = test.page.getByRole('dialog', { name: 'Política de traslado', exact: true });
    await dialog.getByLabel('Permitir solicitudes de traslado').check();
    await dialog.getByRole('textbox', { name: 'Motivo del cambio', exact: true }).fill('Prueba de revisión ausente.');
    await dialog.getByRole('button', { name: 'Guardar política', exact: true }).click();
    await dialog.getByText('No se confirmó el cambio. Actualiza la política antes de reintentar.', { exact: true }).waitFor();
    assert.ok(await dialog.getByRole('button', { name: 'Guardar política', exact: true }).isDisabled());
    const refreshed = test.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/transfer-policy') && response.request().method() === 'GET' && response.ok());
    await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
    await refreshed;
    await test.page.waitForFunction(() => Array.from(document.querySelectorAll('[role="dialog"] input')).some(input => input.type === 'checkbox' && !input.disabled));
    assert.equal(await dialog.getByLabel('Permitir solicitudes de traslado').isChecked(), true);
    assert.ok(await dialog.getByRole('button', { name: 'Guardar política', exact: true }).isDisabled());
    await capture(test.page, 'missing-revision-recovered-390');
    results.push({ role: 'ADMIN_EMPRESA', width: 390, passed: true, missingRevisionCannotConfirm: true, refreshRecoversAuthoritativePolicy: true });
  } finally { await test.context.close(); }
} finally {
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
}
