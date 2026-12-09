import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

// Run through qa-v7-operational.mjs: real production UI, synthetic HTTP only.
const base = process.env.QA_BASE_URL;
assert.ok(base && ['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const output = resolve('node_modules/.cache/gymvip-qa/analytics');
await mkdir(output, { recursive: true });
const org = '11111111-1111-4111-8111-111111111111';
const central = '22222222-2222-4222-8222-111111111111';
const north = '22222222-2222-4222-8222-222222222222';
const other = '33333333-3333-4333-8333-333333333333';
const branches = [central, north].map((id, index) => ({ id, organizationId: org, status: 'ACTIVO', name: index ? 'Norte QA' : 'Central QA' }));
const cases = process.env.QA_ANALYTICS_RED === 'true'
  ? [{ role: 'AUDITOR_EMPRESA', width: 390 }]
  : [390, 1440].flatMap(width => [
    ...['AUDITOR_EMPRESA', 'AUDITOR', 'ADMIN_EMPRESA', 'CONTADOR'].map(role => ({ role, width })),
    { role: 'AUDITOR_EMPRESA', width, denied: true },
  ]);
const observations = [];
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });

function report(query, mode) {
  const selected = query.branchId ? branches.filter(branch => branch.id === query.branchId) : branches;
  const rows = mode === 'empty' ? [] : selected.map(branch => ({
    id: mode === 'incoherent' ? other : branch.id, name: branch.name,
    activeMembers: 10, attendance: 2, uniqueVisitors: 1, expiringMembers: 1,
    withoutAttendance14Days: 2, quarantinedUnits: null, finance: null,
  }));
  return {
    from: query.from, until: query.until, timeZone: 'America/Lima',
    attendanceBasis: 'CURRENT_MEMBER_BRANCH', financeBasis: 'SANDBOX_PAYMENT_AND_REFUND_REGISTRATION_DATE',
    fiscalIssuance: 'NOT_AVAILABLE', bankSettlement: 'NOT_VERIFIED', generatedAt: new Date().toISOString(),
    branches: rows, heatmap: rows.length ? [{ weekday: 1, hour: 8, visits: rows.length * 2 }] : [],
  };
}

async function select(page, label, name) {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name, exact: true }).click();
}

try {
  for (const fixture of cases) {
    const context = await browser.newContext({ viewport: { width: fixture.width, height: 1000 }, timezoneId: 'America/Lima', reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const calls = [], errors = [], failures = [], checks = [];
    const denied = fixture.denied || fixture.role === 'CONTADOR';
    const actor = { id: 'qa-' + fixture.role, email: 'analytics@example.test', firstName: 'Analista QA', roles: [fixture.role],
      permissions: denied ? ['branches.read'] : ['branches.read', 'reports.read', 'reports.export'],
      organizationId: org, organizationName: 'Empresa QA', primaryBranchId: central, branchName: 'Central QA', mfaEnabled: true };
    let mode = 'normal', held, release;
    page.on('pageerror', error => errors.push(error.message));
    await context.addInitScript(user => localStorage.setItem('gymvip_session', JSON.stringify({ token: 'synthetic-analytics', user, lastActivity: Date.now() })), actor);
    await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.fallback() : route.abort('blockedbyclient'));
    await context.route('**/api/v1/**', async route => {
      const request = route.request(), url = new URL(request.url());
      const entry = { path: url.pathname, method: request.method(), query: Object.fromEntries(url.searchParams) };
      calls.push(entry);
      let status = 200, body = [];
      if (url.pathname.endsWith('/auth/me')) body = actor;
      else if (url.pathname.endsWith('/preferences')) body = {};
      else if (url.pathname.endsWith('/enterprise/branches')) body = branches;
      else if (url.pathname === '/api/v1/analytics/operations') {
        assert.equal(entry.method, 'GET');
        assert.equal(entry.query.organizationId, org);
        assert.ok(!entry.query.branchId || branches.some(branch => branch.id === entry.query.branchId));
        const requestMode = mode;
        body = report(entry.query, requestMode);
        if (requestMode === 'hold') { held?.(); await new Promise(done => { release = done; }); }
        if (requestMode === 'forbidden') { status = 403; body = { message: 'Forbidden QA' }; }
        if (requestMode === 'failure') { status = 503; body = { message: 'Unavailable QA' }; }
      } else if (url.pathname.includes('/reports')) body = { metrics: { attendance: 2 } };
      else if (url.pathname.endsWith('/dashboard/metrics')) body = { totalClients: 10, todayAttendance: 2, pendingOrders: 0 };
      try { await route.fulfill({ status, json: body }); }
      catch (error) { if (!request.failure()) throw error; }
    });
    const analyticsCalls = () => calls.filter(call => call.path === '/api/v1/analytics/operations');
    try {
      await page.goto(base + '/reportes', { waitUntil: 'networkidle' });
      const reject = page.getByRole('button', { name: 'Rechazar opcionales', exact: true });
      if (await reject.isVisible()) await reject.click();
      if (denied) {
        assert.equal(analyticsCalls().length, 0, 'No analytics request without reports.read');
        assert.equal(await page.getByRole('heading', { name: 'Control de operación y sedes' }).count(), 0);
        checks.push('denied role never requests analytics');
      } else {
        await page.getByRole('heading', { name: 'Control de operación y sedes' }).waitFor({ timeout: 5000 });
        const panel = page.getByRole('region', { name: 'Control de operación y sedes' });
        const activity = panel.getByRole('table').filter({ hasText: 'Miembros activos actuales' });
        await activity.getByRole('rowheader', { name: 'Central QA', exact: true }).waitFor();
        assert.equal(analyticsCalls().at(-1).query.branchId, central);
        assert.equal(await panel.getByRole('heading', { name: 'Registro económico de prueba' }).count(), 0, 'Unavailable finance is not zero');
        assert.ok(await panel.getByText(/Emisión fiscal no disponible/).isVisible());
        assert.equal(await panel.getByRole('button', { name: 'Abrir revisión', exact: true }).count(), 0, 'Read-only permissions cannot open daily operations');
        checks.push('authorized analytics and unavailable finance');

        const beforeDraft = analyticsCalls().length;
        const until = await panel.getByLabel(/^Hasta \(Lima\)/).inputValue();
        const from = new Date(until + 'T00:00:00Z'); from.setUTCDate(from.getUTCDate() - 6);
        await panel.getByLabel(/^Desde \(Lima\)/).fill(from.toISOString().slice(0, 10));
        assert.equal(analyticsCalls().length, beforeDraft, 'Typing a period does not apply it');
        await panel.getByRole('button', { name: 'Aplicar período', exact: true }).click();
        await activity.getByRole('rowheader', { name: 'Central QA', exact: true }).waitFor();
        assert.equal(analyticsCalls().at(-1).query.from, from.toISOString().slice(0, 10));
        checks.push('draft versus applied period');

        await select(page, 'Sede de operación', 'Todas las sedes autorizadas');
        await activity.getByRole('rowheader', { name: 'Norte QA', exact: true }).waitFor();
        assert.equal(analyticsCalls().at(-1).query.branchId, undefined, 'All branches does not reuse one branch');
        assert.equal(await activity.getByRole('rowheader').count(), 2);
        checks.push('all authorized branches');

        await select(page, 'Sede de operación', 'Central QA');
        await activity.getByRole('rowheader', { name: 'Central QA', exact: true }).waitFor();
        for (const [responseMode, message] of [['empty', /No hay sedes activas dentro de este ámbito/], ['failure', /No pudimos cargar los indicadores/], ['forbidden', /Tu cuenta no permite estos indicadores/], ['incoherent', /indicadores recibidos no son coherentes/]]) {
          mode = responseMode;
          await panel.getByRole('button', { name: 'Actualizar indicadores', exact: true }).click();
          await panel.getByText(message).waitFor();
          assert.equal(await activity.count(), 0, 'No stale report on ' + responseMode);
          assert.ok(await page.getByText('Reportes Personalizables y Métricas', { exact: true }).isVisible(), 'Independent report builder survives');
          await Promise.all([
            page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1/reports' && response.status() === 200),
            page.getByRole('button', { name: 'Actualizar', exact: true }).click(),
          ]);
          assert.ok(await panel.getByText(message).isVisible(), 'Independent update does not erase the analytics state');
          checks.push(responseMode + ' isolated from independent builder');
        }
        mode = 'normal';
        await panel.getByRole('button', { name: 'Reintentar', exact: true }).click();
        await activity.getByRole('rowheader', { name: 'Central QA', exact: true }).waitFor();
        checks.push('retry recovers');

        mode = 'hold';
        const pending = new Promise(done => { held = done; });
        await panel.getByRole('button', { name: 'Actualizar indicadores', exact: true }).click();
        await pending;
        mode = 'normal';
        await select(page, 'Sede de operación', 'Norte QA');
        await activity.getByRole('rowheader', { name: 'Norte QA', exact: true }).waitFor();
        release(); release = null;
        await page.waitForLoadState('networkidle');
        assert.equal(await activity.getByRole('rowheader', { name: 'Central QA', exact: true }).count(), 0, 'Late prior-branch response cannot replace current report');
        assert.equal(analyticsCalls().at(-1).query.branchId, north);
        checks.push('late response discarded after branch change');

        await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
        const geometry = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, sidebarInert: document.querySelector('.app-sidebar')?.inert }));
        assert.ok(geometry.scroll <= geometry.width + 1, 'No document overflow');
        if (fixture.width === 390) assert.equal(geometry.sidebarInert, true, 'Closed mobile navigation is inert');
        const heat = panel.getByLabel('Mapa de asistencias, desplázate para consultar todas las horas', { exact: true });
        await heat.focus();
        assert.equal(await heat.evaluate(node => document.activeElement === node), true, 'Wide table is keyboard reachable');
        await page.keyboard.press('Shift+Tab');
        assert.equal(await heat.evaluate(node => document.activeElement === node), false, 'Table must not trap reverse keyboard navigation');
        await page.keyboard.press('Tab');
        assert.equal(await heat.evaluate(node => document.activeElement === node), true, 'Table participates in sequential keyboard navigation');
        checks.push('responsive geometry and keyboard table access');
      }
      assert.equal(calls.filter(call => !['GET', 'OPTIONS'].includes(call.method)).length, 0, 'No mutating request in this acceptance campaign');
      assert.deepEqual(errors, [], 'No JavaScript errors');
    } catch (error) { failures.push(error.stack); }
    finally {
      release?.();
      await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
      await page.screenshot({ path: resolve(output, `${fixture.role}${fixture.denied ? '-denied' : ''}-${fixture.width}.png`), fullPage: true, animations: 'disabled' }).catch(() => {});
      observations.push({ ...fixture, checks, calls, errors, failures });
      await writeFile(resolve(output, 'results.json'), JSON.stringify({ synthetic: true, realBackend: false, observations }, null, 2));
      await context.close();
    }
    if (failures.length) break;
  }
} finally { await browser.close(); }
assert.deepEqual(observations.flatMap(row => row.failures), []);
console.log(`Analytics UI: ${observations.length} role/viewport cases passed; synthetic HTTP, no real backend or writes.`);
