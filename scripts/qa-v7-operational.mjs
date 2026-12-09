import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// Reuse the repository's synthetic sessions and API contracts, with a loopback
// static server that never loads Vite configuration, dotenv, or provider SDKs.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
assert.equal(resolve(process.cwd()), root, 'Run from gymvip-frontend');
const dist = resolve(root, 'dist');
await stat(resolve(dist, 'index.html'));
const selected = process.argv.slice(2);
const phase = process.env.QA_ROLE_GUARD_PHASE || 'latest';
assert.ok(['red', 'green', 'latest'].includes(phase));
const output = resolve(root, 'node_modules/.cache/gymvip-qa/' + (selected.includes('role-guards') ? `v7-operational-role-guards-${phase}` : 'v7-operational'));
await mkdir(output, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const server = createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    let target = resolve(dist, '.' + path);
    assert.ok(target === dist || target.startsWith(dist + sep));
    if (path.startsWith('/api/')) { response.writeHead(502); response.end('Unmocked API request blocked'); return; }
    try { if (!(await stat(target)).isFile()) target = resolve(dist, 'index.html'); }
    catch { target = resolve(dist, 'index.html'); }
    const body = await readFile(target);
    response.writeHead(200, { 'Content-Type': mime[extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(body);
  } catch { response.writeHead(404); response.end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;
process.env.QA_BASE_URL = base;
process.env.QA_V6_WIDTHS = '390,1440';
process.env.QA_EVIDENCE_DIR = resolve(output, 'workspaces');
const allowed = new Set(['qa-v6-workspaces', 'qa-commercial-scope', 'qa-company-onboarding', 'qa-supplement-pos', 'qa-analytics-scope', 'qa-crm-scope', 'qa-crm-commands', 'qa-campaign-capabilities', 'role-guards']);
const scripts = selected.length ? selected : ['qa-v6-workspaces', 'qa-commercial-scope', 'qa-company-onboarding'];
assert.ok(scripts.every(script => allowed.has(script)), 'Only reviewed synthetic QA scripts may execute');
const results = [], snapshots = [], blocked = [];
let currentScript, snapshotIndex = 0;
const launch = chromium.launch.bind(chromium);
chromium.launch = async options => {
  const browser = await launch(options);
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async options => {
    assert.equal(options?.storageState, undefined, 'Persisted browser state is forbidden');
    const context = await newContext({ ...options, serviceWorkers: 'block' });
    // Existing mock handlers are installed later and take precedence. Anything
    // not mocked must stay local; even same-origin unmocked APIs are aborted.
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === base && !url.pathname.startsWith('/api/')) return route.continue();
      blocked.push({ script: currentScript, origin: url.origin, path: url.pathname, api: url.pathname.startsWith('/api/') });
      return route.abort('blockedbyclient');
    });
    const close = context.close.bind(context);
    context.close = async (...args) => {
      for (const page of context.pages()) {
        if (page.isClosed() || !page.url().startsWith(base)) continue;
        try {
          await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
          const screenshot = `${currentScript}-${page.viewportSize().width}-${++snapshotIndex}.png`;
          const measured = await page.evaluate(() => {
            const sidebar = document.querySelector('.app-sidebar');
            const isVisible = node => { const r = node.getBoundingClientRect(), s = getComputedStyle(node); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
            return {
              title: document.title,
              headings: [...document.querySelectorAll('h1,h2,h3')].filter(isVisible).map(node => node.textContent.trim()),
              scrollWidth: document.documentElement.scrollWidth, viewportWidth: innerWidth,
              sidebar: sidebar ? { inert: sidebar.inert, ariaHidden: sidebar.getAttribute('aria-hidden'), right: sidebar.getBoundingClientRect().right } : null,
              dialogs: [...document.querySelectorAll('[role="dialog"]')].filter(isVisible).map(node => ({ text: node.textContent.slice(0, 180), clientWidth: node.clientWidth, scrollWidth: node.scrollWidth })),
              unnamedControls: [...document.querySelectorAll('button,input,select,textarea')].filter(node => isVisible(node) && !node.disabled && node.type !== 'hidden' && !(node.textContent.trim() || node.getAttribute('aria-label') || node.getAttribute('aria-labelledby') || node.labels?.length || node.title)).map(node => ({ tag: node.tagName, type: node.type })),
            };
          });
          await page.screenshot({ path: resolve(output, screenshot), fullPage: true });
          snapshots.push({ script: currentScript, path: new URL(page.url()).pathname, width: page.viewportSize().width, screenshot, ...measured });
        } catch (error) { snapshots.push({ script: currentScript, captureFailure: error.message }); }
      }
      return close(...args);
    };
    return context;
  };
  return browser;
};

async function roleGuards() {
  const organizationId = '11111111-1111-4111-8111-111111111111';
  const branchId = '22222222-2222-4222-8222-111111111111';
  const supplementId = '55555555-5555-4555-8555-111111111111';
  const permissions = ['branches.read', 'orders.dispatch', 'payments.read', 'payments.create', 'supplements.stock.read', 'supplements.stock.receive'];
  const cases = [
    { name: 'platform-legacy', roles: ['SUPER_ADMIN'], platform: true, selectable: true },
    { name: 'platform-mixed-prefix', roles: ['ROLE_SUPER_ADMIN', 'ROLE_ADMIN_EMPRESA'], permissions, platform: true, selectable: true },
    { name: 'support-mixed', roles: ['SOPORTE_PLATAFORMA', 'ADMIN_EMPRESA'], permissions, platform: true },
    { name: 'support-mixed-prefix', roles: ['ROLE_SOPORTE_PLATAFORMA', 'ROLE_GERENTE_SEDE'], permissions, platform: true },
    { name: 'corporate', roles: ['ADMIN_EMPRESA'], permissions, dispatch: true, receive: true },
    { name: 'branch-prefix', roles: ['ROLE_GERENTE_SEDE'], permissions, dispatch: true, receive: true },
    { name: 'corporate-alias', roles: ['ADMIN'], dispatch: true, receive: true },
    { name: 'permission-read-only', roles: ['ADMIN_EMPRESA'], permissions: ['branches.read', 'orders.dispatch', 'supplements.stock.read'], dispatch: true },
    { name: 'missing-context', roles: ['ADMIN_EMPRESA'], permissions, missingContext: true },
  ];
  const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
  const observations = [];
  try {
    for (const width of [390, 1440]) for (const fixture of cases) {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(15_000);
      const calls = [], errors = [], failures = [];
      const actor = { id: 'qa-' + fixture.name, email: 'operator@example.test', roles: fixture.roles, mfaEnabled: true,
        ...(fixture.permissions ? { permissions: fixture.permissions } : {}),
        ...(!fixture.selectable && !fixture.missingContext ? { organizationId, primaryBranchId: branchId, branchId, organizationName: 'Empresa QA', branchName: 'Central QA' } : {}) };
      page.on('pageerror', error => errors.push(error.message));
      await context.addInitScript(user => localStorage.setItem('gymvip_session', JSON.stringify({ token: 'synthetic-role-guard', user, lastActivity: Date.now() })), actor);
      await context.route('**/api/v1/**', async route => {
        const request = route.request(), url = new URL(request.url());
        calls.push({ path: url.pathname, method: request.method(), query: Object.fromEntries(url.searchParams) });
        let body = [];
        if (url.pathname.endsWith('/auth/me')) body = actor;
        else if (url.pathname.endsWith('/preferences')) body = {};
        else if (url.pathname.endsWith('/platform/licenses')) body = [{ id: organizationId, organizationId, organizationName: 'Empresa QA', status: 'ACTIVA', planCode: 'PRO' }];
        else if (url.pathname.endsWith('/branches')) body = fixture.missingContext ? [] : [{ id: branchId, organizationId, name: 'Central QA', status: 'ACTIVO' }];
        else if (url.pathname === '/api/v1/admin/orders') body = { content: [{ id: 'order-qa', orderNumber: 'PEDIDO-QA', clientName: 'Socio sintético', totalPen: 30, paymentMethod: 'EFECTIVO_MOSTRADOR', orderStatus: 'PENDIENTE_PAGO', paymentStatus: 'PENDIENTE' }] };
        else if (url.pathname.endsWith('/cleanup-expired')) body = { releasedCount: 0 };
        else if (url.pathname === '/api/v1/supplements/stock') body = [{ supplementId, name: 'STOCK QA', currentStock: 7 }];
        else if (url.pathname.endsWith('/stock/entries')) body = { newStock: 8 };
        else if (url.pathname.endsWith('/catalog/supplements')) body = { content: [], totalElements: 0, totalPages: 0 };
        await route.fulfill({ status: 200, json: body });
      });
      const expect = (condition, message) => { if (!condition) failures.push(message); };
      const choose = async (label, value) => {
        await page.getByRole('combobox', { name: label, exact: true }).click();
        await page.getByRole('option', { name: value, exact: true }).click();
      };
      try {
        await page.goto(base + '/pedidos-suplementos', { waitUntil: 'domcontentloaded' });
        const privacy = page.getByRole('button', { name: 'Rechazar opcionales', exact: true });
        if (await privacy.count()) await privacy.click();
        if (fixture.selectable) { await choose('Empresa de trabajo', 'Empresa QA'); await choose('Sede de trabajo', 'Central QA'); }
        await page.getByRole('cell', { name: 'PEDIDO-QA', exact: true }).waitFor();
        const qr = page.getByRole('button', { name: 'Mostrador / Lector QR', exact: true });
        const cleanup = page.getByRole('button', { name: 'Liberar Expiradas', exact: true });
        expect(await qr.count() === (fixture.dispatch ? 1 : 0), 'QR visibility must match operational actor, permission and context');
        expect(await cleanup.count() === (fixture.dispatch ? 1 : 0), 'Cleanup visibility must match operational actor, permission and context');
        if (fixture.dispatch) {
          await qr.click(); await page.getByRole('button', { name: 'Volver a Bandejas', exact: true }).click();
          await cleanup.click(); await page.getByText(/0 reservas expiradas liberadas/).waitFor();
          const call = calls.find(call => call.path.endsWith('/cleanup-expired'));
          expect(call?.query.organizationId === organizationId && call?.query.branchId === branchId, 'Cleanup keeps company and branch');
        }
        await page.screenshot({ path: resolve(output, `${fixture.name}-${width}-orders.png`), fullPage: true, animations: 'disabled' });
        await page.goto(base + '/suplementos', { waitUntil: 'domcontentloaded' });
        if (fixture.selectable) { await choose('Empresa de trabajo', 'Empresa QA'); await choose('Sede de trabajo', 'Central QA'); }
        if (fixture.missingContext) await page.getByText('No hay una sede activa autorizada para esta operación. Solicita revisar la asignación de tu cuenta.', { exact: true }).waitFor();
        else {
          await page.getByRole('heading', { name: 'Stock de suplementos por sede', exact: true }).waitFor();
          await choose('Suplemento', 'STOCK QA · 7 unidades');
        }
        const receive = page.getByRole('button', { name: 'Confirmar entrada', exact: true });
        expect(await receive.count() === (fixture.receive ? 1 : 0), 'Stock entry visibility must match operational actor, permission and context');
        if (fixture.receive) {
          await page.getByRole('spinbutton', { name: 'Unidades a ingresar', exact: false }).fill('1');
          await page.getByRole('textbox', { name: 'Motivo de la entrada', exact: false }).fill('Entrada sintética de QA');
          await receive.click(); await page.getByText(/Entrada registrada en el kardex/).waitFor();
          const call = calls.find(call => call.path.endsWith('/stock/entries'));
          expect(call?.query.organizationId === organizationId && call?.query.branchId === branchId, 'Stock entry keeps company and branch');
        }
        if (fixture.platform || fixture.missingContext) expect(!calls.some(call => !['GET', 'OPTIONS'].includes(call.method)), 'Platform or missing-context views must issue no mutating requests');
        expect(errors.length === 0, 'No page errors');
        await page.screenshot({ path: resolve(output, `${fixture.name}-${width}-stock.png`), fullPage: true, animations: 'disabled' });
      } catch (error) { failures.push(error.message); }
      finally {
        observations.push({ name: fixture.name, roles: fixture.roles, width, failures, calls, errors });
        await context.close();
      }
    }
  } finally { await browser.close(); }
  await writeFile(resolve(output, 'role-cases.json'), JSON.stringify(observations, null, 2));
  assert.deepEqual(observations.filter(observation => observation.failures.length).map(({ name, width, failures }) => ({ name, width, failures })), []);
}

try {
  for (const script of scripts) {
    currentScript = script;
    const startedAt = new Date().toISOString();
    console.log(`START ${script}`);
    try {
      if (script === 'role-guards') await roleGuards();
      else await import(new URL(`./${script}.mjs`, import.meta.url));
      results.push({ script, status: 'APROBADO', startedAt, finishedAt: new Date().toISOString() });
    } catch (error) {
      results.push({ script, status: 'FALLIDO', startedAt, finishedAt: new Date().toISOString(), error: error.message, stack: error.stack });
    }
    await writeFile(resolve(output, 'results.json'), JSON.stringify({ scope: 'Synthetic loopback-only phase 0; existing QA scenarios, not all screens', results, snapshots, blocked }, null, 2));
    console.log(`END ${script} ${results.at(-1).status}`);
  }
} finally {
  chromium.launch = launch;
  await new Promise(done => server.close(done));
}
console.log(JSON.stringify(results));
if (results.some(result => result.status !== 'APROBADO')) process.exitCode = 1;
