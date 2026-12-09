import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

// Real production screens, synthetic HTTP only; use qa-v7-operational.mjs.
const base = process.env.QA_BASE_URL;
assert.ok(base && ['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const output = resolve('node_modules/.cache/gymvip-qa/crm');
await mkdir(output, { recursive: true });
const org = '11111111-1111-4111-8111-111111111111';
const branch = '22222222-2222-4222-8222-111111111111';
const taskId = '33333333-3333-4333-8333-111111111111';
const clientId = '44444444-4444-4444-8444-111111111111';
const task = { id: taskId, clientId, code: 'SEG-A1234567', title: 'Seguimiento de prueba', memberName: 'Socio QA', memberCode: 'MAR-QA', ownerName: 'Responsable QA',
  category: 'GENERAL', dueDate: '2026-12-10', status: 'OPEN', revision: 0, memberAvailable: true, mine: true, canChange: false };
const cases = [390, 1440].flatMap(width => [
  { name: 'reception', roles: ['RECEPCION'], width },
  { name: 'prefixed-reception', roles: ['ROLE_RECEPCION'], width },
  { name: 'mixed-support', roles: ['ADMIN_EMPRESA', 'ROLE_SOPORTE_PLATAFORMA'], width, denied: true },
]);
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
const results = [];
try {
  for (const fixture of cases) {
    const context = await browser.newContext({ viewport: { width: fixture.width, height: 1000 }, reducedMotion: 'reduce', timezoneId: 'America/Lima' });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const calls = [], errors = [], checks = [], failures = [];
    let mode = 'normal', detailMode = 'failure';
    const actor = { id: '55555555-5555-4555-8555-111111111111', email: 'crm@example.test', roles: fixture.roles, firstName: 'Operador QA', mfaEnabled: true,
      organizationId: org, organizationName: 'Empresa QA', branchId: branch, primaryBranchId: branch, branchName: 'Sede QA', permissions: ['members.read', 'branches.read'] };
    page.on('pageerror', error => errors.push(error.message));
    await context.addInitScript(user => localStorage.setItem('gymvip_session', JSON.stringify({ token: 'synthetic-crm', user, lastActivity: Date.now() })), actor);
    await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.fallback() : route.abort('blockedbyclient'));
    await context.route('**/api/v1/**', async route => {
      const request = route.request(), url = new URL(request.url());
      const call = { path: url.pathname, method: request.method(), query: Object.fromEntries(url.searchParams) };
      calls.push(call);
      let status = 200, body = [];
      if (url.pathname.endsWith('/auth/me')) body = actor;
      else if (url.pathname.endsWith('/preferences')) body = {};
      else if (url.pathname.endsWith('/enterprise/branches')) body = [{ id: branch, organizationId: org, name: 'Sede QA', status: 'ACTIVO' }];
      else if (url.pathname.startsWith('/api/v1/crm/followups')) {
        assert.equal(call.method, 'GET', 'Read-only CRM campaign never mutates');
        assert.equal(call.query.organizationId, org);
        assert.equal(call.query.branchId, branch);
        if (url.pathname.endsWith('/' + taskId)) {
          if (detailMode === 'failure') { status = 503; body = { message: 'Detalle no disponible QA' }; }
          else body = { task, history: [{ action: 'CREATE', revision: 0, title: task.title, reason: 'Alta de prueba QA', dueDate: task.dueDate, category: 'GENERAL', status: 'OPEN', recordedAt: new Date().toISOString() }], hasMore: false };
        } else {
          body = { items: mode === 'empty' ? [] : [task], page: Number(call.query.page), size: Number(call.query.size), hasNext: false, canCreate: false, canTeam: false, today: '2026-12-08' };
          if (mode === 'failure') { status = 503; body = { message: 'Listado no disponible QA' }; }
        }
      } else if (url.pathname.endsWith('/clients') || url.pathname.endsWith('/coverage')) body = { content: [], totalElements: 0, totalPages: 0, page: 0, size: 20 };
      try { await route.fulfill({ status, json: body }); }
      catch (error) { if (!request.failure()) throw error; }
    });
    try {
      await page.goto(base + '/miembros', { waitUntil: 'networkidle' });
      const reject = page.getByRole('button', { name: 'Rechazar opcionales', exact: true });
      if (await reject.isVisible()) await reject.click();
      const open = page.getByRole('button', { name: 'Seguimiento CRM', exact: true });
      if (fixture.denied) {
        assert.equal(await open.count(), 0, 'Platform support cannot enter gym CRM through a mixed role');
        assert.equal(calls.filter(call => call.path.startsWith('/api/v1/crm/')).length, 0);
        checks.push('mixed platform support excluded before API');
      } else {
        await open.click();
        const panel = page.getByRole('region', { name: 'Seguimiento de miembros', exact: true });
        const taskCell = panel.getByRole('cell', { name: /^Seguimiento de prueba/ });
        await taskCell.waitFor();
        assert.ok(await panel.getByRole('button', { name: 'Nuevo seguimiento', exact: true }).isDisabled());
        await panel.getByRole('combobox', { name: 'Responsable', exact: true }).click();
        assert.equal(await page.getByRole('option', { name: 'Equipo autorizado', exact: true }).count(), 0, 'No team capability invented');
        await page.keyboard.press('Escape');
        checks.push('canonical/prefixed reception preserves read-only capabilities');

        await panel.getByRole('button', { name: 'Ver detalle', exact: true }).click();
        const dialog = page.getByRole('dialog', { name: /^Seguimiento ·/ });
        await dialog.getByRole('alert').waitFor();
        assert.equal(await page.locator('section[aria-labelledby="crm-title"] tbody tr').filter({ hasText: task.title }).count(), 1, 'Detail failure preserves the background listing while the modal hides it from accessibility');
        detailMode = 'normal';
        await dialog.getByRole('button', { name: 'Reintentar detalle', exact: true }).click();
        await dialog.getByText(/Consulta autorizada/).waitFor();
        assert.equal(await dialog.getByRole('button', { name: 'Cancelar tarea', exact: true }).count(), 0);
        assert.equal(await dialog.getByRole('button', { name: 'Revisar edición', exact: true }).count(), 0);
        await dialog.getByRole('button', { name: 'Cerrar detalle', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' });
        await taskCell.waitFor();
        checks.push('partial detail failure, retry and read-only detail');

        const crmLists = () => calls.filter(call => call.path === '/api/v1/crm/followups');
        const before = crmLists().length;
        await panel.getByLabel('Título, miembro o código', { exact: true }).fill('Seguimiento');
        assert.equal(crmLists().length, before, 'Typing does not apply filters');
        await panel.getByRole('button', { name: 'Aplicar filtros', exact: true }).click();
        await taskCell.waitFor();
        assert.equal(crmLists().at(-1).query.query, 'Seguimiento');
        assert.equal(crmLists().at(-1).query.owner, 'MINE');
        checks.push('draft versus applied filters preserve owner and scope');

        mode = 'empty';
        await panel.getByRole('button', { name: 'Aplicar filtros', exact: true }).click();
        await panel.getByText('No hay seguimientos con estos filtros en la sede seleccionada.').waitFor();
        mode = 'failure';
        await panel.getByRole('button', { name: 'Aplicar filtros', exact: true }).click();
        await panel.getByRole('alert').waitFor();
        assert.equal(await panel.getByText('No hay seguimientos con estos filtros en la sede seleccionada.').count(), 0, 'Failure is distinct from empty');
        mode = 'normal';
        await panel.getByRole('button', { name: 'Reintentar', exact: true }).click();
        await taskCell.waitFor();
        checks.push('empty versus failure and recovery');
      }
      await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.equal(calls.filter(call => !['GET', 'OPTIONS'].includes(call.method)).length, 0);
      assert.deepEqual(errors, []);
    } catch (error) { failures.push(error.stack); }
    finally {
      await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
      await page.screenshot({ path: resolve(output, fixture.name + '-' + fixture.width + '.png'), fullPage: true, animations: 'disabled' }).catch(() => {});
      results.push({ ...fixture, checks, calls, errors, failures });
      await writeFile(resolve(output, 'results.json'), JSON.stringify({ synthetic: true, realBackend: false, results }, null, 2));
      await context.close();
    }
    if (failures.length) break;
  }
} finally { await browser.close(); }
assert.deepEqual(results.flatMap(row => row.failures), []);
console.log(`CRM UI: ${results.length} role/viewport cases passed; synthetic HTTP, no real backend or writes.`);
