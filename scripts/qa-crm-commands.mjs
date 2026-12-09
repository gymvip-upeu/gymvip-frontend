import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

// Only the loopback runner is accepted. Every write below is a synthetic route.
const base = process.env.QA_BASE_URL;
assert.ok(base && ['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const output = resolve('node_modules/.cache/gymvip-qa/crm-commands');
await mkdir(output, { recursive: true });
const org = '11111111-1111-4111-8111-111111111111';
const branch = '22222222-2222-4222-8222-111111111111';
const taskId = '33333333-3333-4333-8333-111111111111';
const clientId = '44444444-4444-4444-8444-111111111111';
const actor = { id: '55555555-5555-4555-8555-111111111111', email: 'crm@example.test', firstName: 'Responsable QA', roles: ['ROLE_RECEPCION'], mfaEnabled: true,
  organizationId: org, primaryBranchId: branch, branchId: branch, organizationName: 'Empresa QA', branchName: 'Sede QA', permissions: ['members.read', 'members.update', 'branches.read'] };
const title = 'Seguimiento recuperable QA';
const results = [];
const within = promise => { let timer; return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Synthetic write did not reach the route')), 15000); })]).finally(() => clearTimeout(timer)); };
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce', timezoneId: 'America/Lima' });
    const page = await context.newPage(); page.setDefaultTimeout(15_000);
    const calls = [], writes = [], errors = [], failures = [], checks = [], commands = new Map();
    let task = null, history = [], applications = 0, moved = false, releaseFirst, firstStarted;
    const firstRequest = new Promise(done => { firstStarted = done; });
    const currentTask = () => task && ({ ...task, memberAvailable: !moved, memberName: moved ? 'Miembro fuera del ámbito' : 'Socio QA', memberCode: moved ? null : 'MAR-QA' });
    page.on('pageerror', error => errors.push(error.message));
    await context.addInitScript(user => localStorage.setItem('gymvip_session', JSON.stringify({ token: 'synthetic-crm-write', user, lastActivity: Date.now() })), actor);
    await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.fallback() : route.abort('blockedbyclient'));
    await context.route('**/api/v1/**', async route => {
      const request = route.request(), url = new URL(request.url()), method = request.method();
      calls.push({ path: url.pathname, method });
      let body = [];
      if (url.pathname.endsWith('/auth/me')) body = actor;
      else if (url.pathname.endsWith('/preferences')) body = {};
      else if (url.pathname.endsWith('/enterprise/branches')) body = [{ id: branch, organizationId: org, name: 'Sede QA', status: 'ACTIVO' }];
      else if (url.pathname.startsWith('/api/v1/crm/followups')) {
        assert.equal(url.searchParams.get('organizationId'), org); assert.equal(url.searchParams.get('branchId'), branch);
        if (method === 'POST') {
          const raw = request.postData(), value = JSON.parse(raw); writes.push({ path: url.pathname, raw, value });
          const prior = commands.get(value.requestId);
          if (prior) { assert.equal(raw, prior.raw, 'Replay must preserve the exact request body'); body = prior.ack; }
          else {
            assert.ok(['CREATE', 'CANCEL'].includes(value.action));
            assert.equal(value.expectedRevision, value.action === 'CREATE' ? 0 : task.revision);
            if (value.action === 'CREATE') {
              assert.equal(task, null); assert.equal(value.clientId, clientId);
              task = { id: taskId, clientId, code: 'SEG-A1234567', ownerName: 'Responsable QA', title: value.title, category: value.category, dueDate: value.dueDate, status: 'OPEN', revision: 0, mine: true, canChange: true };
            } else {
              assert.equal(url.pathname, '/api/v1/crm/followups/' + taskId + '/commands');
              assert.equal(value.title, null); assert.equal(value.category, null); assert.equal(value.dueDate, null);
              task = { ...task, status: 'CANCELLED', revision: task.revision + 1, canChange: false };
            }
            applications++;
            history.push({ action: value.action, revision: task.revision, title: task.title, category: task.category, dueDate: task.dueDate, status: task.status, reason: value.reason, recordedAt: new Date().toISOString() });
            body = { requestId: value.requestId, taskId, revision: task.revision };
            commands.set(value.requestId, { raw, ack: body });
          }
          if (writes.length === 1) {
            const hold = new Promise(done => { releaseFirst = done; }); firstStarted(); await hold;
            await route.abort('failed'); return; // Simulated commit with lost acknowledgment.
          }
        } else if (url.pathname.endsWith('/candidates')) body = [{ id: clientId, name: 'Socio QA', code: 'MAR-QA' }];
        else if (url.pathname.endsWith('/' + taskId)) body = { task: currentTask(), history, hasMore: false };
        else body = { items: task && (url.searchParams.get('status') === 'ALL' || url.searchParams.get('status') === task.status) ? [currentTask()] : [], page: Number(url.searchParams.get('page')), size: Number(url.searchParams.get('size')), hasNext: false, canCreate: true, canTeam: false, today: '2026-12-08' };
      } else if (url.pathname.endsWith('/clients') || url.pathname.endsWith('/coverage')) body = { content: [], totalElements: 0, totalPages: 0, page: 0, size: 20 };
      try { await route.fulfill({ status: 200, json: body }); } catch (error) { if (!request.failure()) throw error; }
    });
    const openCrm = async () => {
      const reject = page.getByRole('button', { name: 'Rechazar opcionales', exact: true }); if (await reject.isVisible()) await reject.click();
      await page.getByRole('button', { name: 'Seguimiento CRM', exact: true }).click();
      await page.getByRole('heading', { name: 'Seguimiento de miembros', exact: true }).waitFor();
    };
    try {
      await page.goto(base + '/miembros', { waitUntil: 'networkidle' }); await openCrm();
      const panel = page.getByRole('region', { name: 'Seguimiento de miembros', exact: true });
      await panel.getByRole('button', { name: 'Nuevo seguimiento', exact: true }).click();
      const form = page.getByRole('dialog', { name: 'Nuevo seguimiento', exact: true });
      await form.getByLabel('Buscar miembro por nombre o código', { exact: true }).fill('Socio');
      await form.getByRole('button', { name: 'Buscar miembro', exact: true }).click();
      await form.getByRole('combobox', { name: /^Miembro del seguimiento/ }).click();
      await page.getByRole('option', { name: 'Socio QA · MAR-QA', exact: true }).click();
      await form.getByLabel(/^Título del seguimiento/).fill(title);
      await form.getByLabel(/^Vencimiento \(Lima\)/).fill('2026-12-10');
      await form.getByRole('button', { name: 'Revisar alta', exact: true }).click();
      const confirmation = page.getByRole('dialog', { name: 'Crear seguimiento', exact: true });
      assert.equal(writes.length, 0, 'Preparing a change never writes');
      const button = await confirmation.getByRole('button', { name: 'Confirmar cambio', exact: true }).boundingBox();
      assert.ok(button);
      await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2, { clickCount: 2, delay: 20 });
      await within(firstRequest);
      assert.equal(writes.length, 1, 'Double click sends one write');
      assert.ok(await confirmation.getByRole('button', { name: 'Registrando…', exact: true }).isDisabled());
      releaseFirst(); releaseFirst = null;
      await confirmation.getByRole('button', { name: 'Recuperar intento', exact: true }).waitFor();
      assert.equal(writes.length, 1, 'Lost acknowledgment is not retried automatically');
      checks.push('confirm-before-send, double click and uncertain outcome');

      await page.reload({ waitUntil: 'networkidle' }); await openCrm();
      await panel.getByRole('button', { name: 'Recuperar intento', exact: true }).waitFor();
      assert.ok(await panel.getByRole('button', { name: 'Nuevo seguimiento', exact: true }).isDisabled());
      assert.equal(writes.length, 1, 'Reload restores without automatic replay');
      moved = true;
      await panel.getByRole('button', { name: 'Recuperar intento', exact: true }).click();
      const detail = page.getByRole('dialog', { name: /^Seguimiento ·/ });
      await detail.getByText(/El miembro ya no está activo en esta sede/).waitFor();
      assert.equal(writes.length, 2); assert.equal(writes[0].raw, writes[1].raw);
      assert.equal(applications, 1, 'The synthetic server committed once; this is not a SQL proof');
      assert.equal(await detail.getByRole('button', { name: 'Revisar edición', exact: true }).count(), 0);
      assert.equal(await detail.getByRole('button', { name: 'Finalizar', exact: true }).count(), 0);
      checks.push('reload recovers the original body; transferred member only offers cancellation');

      await detail.getByLabel('Motivo de cancelación', { exact: true }).fill('Revisión histórica por traslado');
      await detail.getByRole('button', { name: 'Cancelar tarea', exact: true }).click();
      const cancel = page.getByRole('dialog', { name: 'Cancelar seguimiento', exact: true });
      await cancel.getByRole('button', { name: 'Volver', exact: true }).click();
      await cancel.waitFor({ state: 'hidden' }); assert.equal(writes.length, 2, 'Dismissed confirmation never cancels');
      await detail.getByRole('button', { name: 'Cancelar tarea', exact: true }).click();
      await cancel.getByRole('button', { name: 'Confirmar cambio', exact: true }).click();
      await cancel.waitFor({ state: 'hidden' });
      await detail.getByText(/Consulta autorizada/).waitFor();
      assert.equal(writes.length, 3); assert.equal(applications, 2);
      assert.equal(task.status, 'CANCELLED'); assert.equal(task.revision, 1);
      assert.equal(history.length, 2); assert.equal(history[0].action, 'CREATE'); assert.equal(history[1].action, 'CANCEL');
      assert.ok(await detail.getByRole('table', { name: 'Historial de seguimiento', exact: true }).getByText('Revisión histórica por traslado', { exact: true }).isVisible());
      assert.equal(await detail.getByRole('button', { name: 'Cancelar tarea', exact: true }).count(), 0);
      await detail.getByRole('button', { name: 'Cerrar detalle', exact: true }).click();
      await detail.waitFor({ state: 'hidden' });
      await page.reload({ waitUntil: 'networkidle' });
      await openCrm();
      assert.equal(writes.length, 3, 'A confirmed command is not replayed after another reload');
      assert.equal(await panel.getByText(/Pendiente:/).count(), 0);
      await panel.getByRole('button', { name: 'Nuevo seguimiento', exact: true }).click();
      await form.waitFor();
      await form.getByRole('button', { name: 'Cerrar', exact: true }).click();
      await form.waitFor({ state: 'hidden' });
      assert.equal(writes.length, 3, 'A fresh draft is available without another write');
      checks.push('cancellation confirmation, history, revision and persistent pending cleanup after reload');
      assert.ok(calls.filter(call => !['GET', 'OPTIONS'].includes(call.method)).every(call => call.method === 'POST' && call.path.startsWith('/api/v1/crm/followups')));
      assert.deepEqual(errors, []);
      await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    } catch (error) { failures.push(error.stack); }
    finally {
      releaseFirst?.();
      await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
      await page.screenshot({ path: resolve(output, 'commands-' + width + '.png'), fullPage: true, animations: 'disabled' }).catch(() => {});
      results.push({ width, checks, writes, applications, calls, errors, failures });
      await writeFile(resolve(output, 'results.json'), JSON.stringify({ synthetic: true, realBackend: false, results }, null, 2));
      await context.close();
    }
    if (failures.length) break;
  }
} finally { await browser.close(); }
assert.deepEqual(results.flatMap(row => row.failures), []);
console.log(`CRM commands UI: ${results.length} viewport cases passed; only synthetic writes, no SQL or provider verification.`);
