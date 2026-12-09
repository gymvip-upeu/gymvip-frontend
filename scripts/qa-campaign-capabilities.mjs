import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

// Synthetic HTTP on the isolated loopback runner. No campaign is sent externally.
const base = process.env.QA_BASE_URL;
assert.ok(base && ['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const out = resolve('node_modules/.cache/gymvip-qa/campaign-capabilities');
await mkdir(out, { recursive: true });
const org = '11111111-1111-4111-8111-111111111111';
const branch = '22222222-2222-4222-8222-111111111111';
const actor = { id: '55555555-5555-4555-8555-111111111111', email: 'campaign@example.test', roles: ['ADMIN_EMPRESA'], mfaEnabled: true,
  organizationId: org, primaryBranchId: branch, branchId: branch, organizationName: 'Empresa QA', branchName: 'Sede QA', permissions: ['members.read', 'branches.read', 'communications.read', 'communications.configure'] };
const campaign = { id: '33333333-3333-4333-8333-111111111111', code: 'CAM-A1234567', title: 'Campaña QA guardada', message: 'Novedades para socios que aceptaron esta comunicación.',
  segment: 'ALL', status: 'DRAFT', expiresOn: '2026-12-10', revision: 0, recipientCount: 0 };
const results = [];
const cases = process.env.QA_CAMPAIGNS_RED === 'true' ? [{ width: 390, mode: 'conflict' }]
  : [390, 1440].flatMap(width => ['conflict', 'uncertain'].map(mode => ({ width, mode })));
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
try {
  for (const { width, mode } of cases) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, timezoneId: 'America/Lima', reducedMotion: 'reduce' });
    const page = await context.newPage(); page.setDefaultTimeout(15_000);
    const calls = [], errors = [], failures = [], writes = [];
    let canManage = true, eligibleCount = 0;
    page.on('pageerror', error => errors.push(error.message));
    await context.addInitScript(user => localStorage.setItem('gymvip_session', JSON.stringify({ token: 'synthetic-campaign', user, lastActivity: Date.now() })), actor);
    await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.fallback() : route.abort('blockedbyclient'));
    await context.route('**/api/v1/**', async route => {
      const request = route.request(), url = new URL(request.url()), method = request.method();
      calls.push({ path: url.pathname, method });
      let status = 200, body = [];
      if (url.pathname.endsWith('/auth/me')) body = actor;
      else if (url.pathname.endsWith('/preferences')) body = {};
      else if (url.pathname.endsWith('/enterprise/branches')) body = [{ id: branch, organizationId: org, name: 'Sede QA', status: 'ACTIVO' }];
      else if (url.pathname === '/api/v1/crm/followups') body = { items: [], page: 0, size: 25, hasNext: false, canCreate: false, canTeam: false, today: '2026-12-08' };
      else if (url.pathname.startsWith('/api/v1/crm/campaigns')) {
        assert.equal(url.searchParams.get('organizationId'), org); assert.equal(url.searchParams.get('branchId'), branch);
        if (method === 'POST') {
          const raw = request.postData(); writes.push(raw);
          assert.equal(JSON.parse(raw).action, 'CREATE'); canManage = false;
          if (mode === 'uncertain' && writes.length === 1) { await route.abort('failed'); return; }
          if (mode === 'uncertain') { assert.equal(raw, writes[0]); status = 403; body = { code: 'ACCESS_DENIED' }; }
          else { status = 409; body = { code: 'REVISION_CONFLICT' }; }
        } else if (url.pathname.endsWith('/audience')) body = { eligibleCount, limit: 250, exceedsLimit: eligibleCount > 250, checkedAt: new Date().toISOString() };
        else if (url.pathname.endsWith('/' + campaign.id)) body = { campaign, canManage, history: [{ ...campaign, action: 'CREATE', reason: 'Alta de prueba', recordedAt: new Date().toISOString() }], hasMore: false };
        else body = { items: [campaign], page: 0, hasNext: false, canManage, today: '2026-12-08' };
      } else if (url.pathname.endsWith('/clients') || url.pathname.endsWith('/coverage')) body = { content: [], totalElements: 0, totalPages: 0, page: 0, size: 20 };
      try { await route.fulfill({ status, json: body }); } catch (error) { if (!request.failure()) throw error; }
    });
    try {
      await page.goto(base + '/miembros', { waitUntil: 'networkidle' });
      const reject = page.getByRole('button', { name: 'Rechazar opcionales', exact: true }); if (await reject.isVisible()) await reject.click();
      await page.getByRole('button', { name: 'Seguimiento CRM', exact: true }).click();
      const panel = page.getByRole('region', { name: 'Campañas en la app', exact: true });
      await panel.getByRole('button', { name: 'Ver detalle', exact: true }).click();
      const publish = panel.getByRole('button', { name: 'Revisar publicación', exact: true });
      await panel.getByLabel(/^Mensaje en texto simple/).waitFor();
      assert.ok(await publish.isDisabled(), 'Publication requires a consented audience preview');
      for (const count of [0, 251, 250]) {
        eligibleCount = count;
        await panel.getByRole('button', { name: 'Consultar audiencia', exact: true }).click();
        await panel.getByRole('alert').filter({ hasText: count === 251 ? 'Más de 250 socios' : `${count} socios elegibles al consultar.` }).waitFor();
        assert.equal(await publish.isDisabled(), count !== 250, 'Only a nonempty preview within the limit can be reviewed');
      }
      await panel.getByLabel(/^Mensaje en texto simple/).fill('Mensaje revisado que todavía no está guardado.');
      assert.ok(await publish.isDisabled(), 'Unsaved content cannot be published with an old preview');
      await panel.getByLabel(/^Mensaje en texto simple/).fill(campaign.message);
      await panel.getByLabel(/^Motivo de la operación/).fill('Publicación de prueba revisada');
      await publish.click();
      const publication = page.getByRole('dialog', { name: 'Publicar en la app', exact: true });
      await publication.waitFor();
      assert.equal(calls.filter(call => call.method === 'POST').length, 0);
      await publication.getByRole('button', { name: 'Volver', exact: true }).click();
      await publication.waitFor({ state: 'hidden' });
      assert.equal(calls.filter(call => call.method === 'POST').length, 0, 'Dismissed publication never sends');
      await panel.getByRole('button', { name: 'Nuevo borrador', exact: true }).click();
      await panel.getByLabel(/^Título/).fill('Campaña de prueba QA');
      await panel.getByLabel(/^Mensaje en texto simple/).fill('Novedades de prueba para los socios con consentimiento.');
      await panel.getByLabel(/^Caducidad al terminar el día/).fill('2026-12-10');
      await panel.getByLabel(/^Motivo de la operación/).fill('Validación de capacidades vigentes');
      await panel.getByRole('button', { name: 'Revisar borrador', exact: true }).click();
      const confirm = page.getByRole('dialog', { name: 'Crear borrador', exact: true });
      const refresh = mode === 'conflict' ? page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/crm/campaigns' && r.request().method() === 'GET') : null;
      await confirm.getByRole('button', { name: 'Confirmar operación', exact: true }).click();
      if (mode === 'conflict') {
        assert.equal((await (await refresh).json()).canManage, false);
        await confirm.waitFor({ state: 'hidden' }); await page.waitForLoadState('networkidle');
        assert.ok(await panel.getByRole('button', { name: 'Nuevo borrador', exact: true }).isDisabled());
        assert.ok(await panel.getByRole('button', { name: 'Revisar borrador', exact: true }).isDisabled(), 'An open draft must stop offering fresh commands after API canManage becomes false');
        assert.ok(await panel.getByLabel(/^Título/).isDisabled());
        assert.ok(await panel.getByText(/La consulta actual solo permite leer campañas/).isVisible());
        await panel.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
        await panel.getByRole('button', { name: 'Ver detalle', exact: true }).click();
        await panel.getByText(campaign.message, { exact: true }).waitFor();
        assert.equal(await publish.count(), 0, 'Detail remains readable without offering publication');
        assert.equal(await panel.getByRole('button', { name: 'Cancelar campaña', exact: true }).count(), 0);
        assert.equal(writes.length, 1);
      } else {
        await confirm.getByRole('button', { name: 'Recuperar intento', exact: true }).waitFor();
        assert.equal(writes.length, 1);
        await page.reload({ waitUntil: 'networkidle' });
        await page.getByRole('button', { name: 'Seguimiento CRM', exact: true }).click();
        await panel.getByRole('button', { name: 'Recuperar intento', exact: true }).waitFor();
        assert.ok(await panel.getByRole('button', { name: 'Nuevo borrador', exact: true }).isDisabled());
        assert.equal(writes.length, 1, 'Reload never automatically retries an uncertain campaign');
        const denied = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/crm/campaigns' && r.status() === 403);
        await panel.getByRole('button', { name: 'Recuperar intento', exact: true }).click();
        await denied; await page.waitForLoadState('networkidle');
        await panel.getByText(/Tu cuenta no permite esta acción/).waitFor();
        assert.equal(writes.length, 2); assert.equal(writes[0], writes[1]);
        await page.reload({ waitUntil: 'networkidle' });
        await page.getByRole('button', { name: 'Seguimiento CRM', exact: true }).click();
        await panel.getByRole('button', { name: 'Recuperar intento', exact: true }).waitFor();
        assert.equal(writes.length, 2, 'An unauthorized recovery preserves the unresolved attempt without another send');
        assert.ok(await panel.getByRole('button', { name: 'Nuevo borrador', exact: true }).isDisabled());
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.deepEqual(errors, []);
    } catch (error) { failures.push(error.stack); }
    finally {
      await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
      await page.screenshot({ path: resolve(out, 'revoked-' + mode + '-' + width + '.png'), fullPage: true, animations: 'disabled' }).catch(() => {});
      results.push({ width, mode, calls, writes, errors, failures });
      await writeFile(resolve(out, 'results.json'), JSON.stringify({ synthetic: true, realBackend: false, results }, null, 2));
      await context.close();
    }
    if (failures.length) break;
  }
} finally { await browser.close(); }
assert.deepEqual(results.flatMap(row => row.failures), []);
console.log(`Campaign capabilities: ${results.length} viewport cases passed with synthetic HTTP.`);
