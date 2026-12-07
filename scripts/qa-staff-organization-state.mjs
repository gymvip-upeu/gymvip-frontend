import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:5178';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const output = 'node_modules/.cache/gymvip-qa/staff-organization-state';
await mkdir(output, { recursive: true });
const organizationId = '11111111-1111-4111-8111-111111111111';
const branchId = '22222222-2222-4222-8222-111111111111';
const roles = [{ code: 'RECEPCION', displayName: 'Colaborador', level: 'BRANCH', privileged: false }];
const results = [];
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });

async function settle(page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter(animation =>
    animation.effect?.getTiming().iterations !== Infinity).map(animation => animation.finished.catch(() => {}))));
}

try {
  for (const width of [390, 1440]) {
    for (const scenario of ['pending', 'inactive', 'unknown', 'unavailable', 'active', 'legacy-admin', 'replaced-session']) {
      const context = await browser.newContext({ viewport: { width, height: 1050 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      const posts = [];
      let licenseReads = 0;
      let recovered = false;
      let captureCreate;
      let releaseCreate;
      const createCaptured = new Promise(resolve => { captureCreate = resolve; });
      const createReleased = new Promise(resolve => { releaseCreate = resolve; });
      const user = {
        id: 'operator', email: 'operator@example.test', roles: [scenario === 'legacy-admin' ? 'ADMIN_EMPRESA' : 'SUPER_ADMIN'],
        primaryBranchId: branchId, mfaEnabled: true,
      };
      const company = {
        organizationId, organizationName: 'Empresa QA', status: 'ACTIVA',
        organizationStatus: scenario === 'pending' ? 'PENDIENTE_ACTIVACION' : scenario === 'inactive' ? 'INACTIVO'
          : scenario === 'unknown' ? undefined : 'ACTIVO',
      };
      const ownBranch = { id: branchId, organizationId, name: 'Sede autorizada QA', status: 'ACTIVO' };
      await context.addInitScript(user => localStorage.setItem('gymvip_session', JSON.stringify({
        token: 'synthetic-staff-organization-session', lastActivity: Date.now(), user,
      })), user);
      await page.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.fallback() : route.abort());
      await page.route('**/api/v1/**', route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        let body = [];
        if (path.endsWith('/auth/me')) body = user;
        else if (path.endsWith('/preferences')) body = {};
        else if (path.endsWith('/platform/licenses')) {
          licenseReads++;
          if (scenario === 'unavailable' && licenseReads > 1 && !recovered) return route.fulfill({ status: 503, json: { message: 'Unavailable' } });
          body = [{ ...company, ...(recovered ? { organizationStatus: 'ACTIVO' } : {}) }];
        } else if (path.endsWith('/enterprise/branches')) body = [
          ownBranch,
          // A legacy actor's scope is resolved on the server; its authorized list contains only its company.
          ...(scenario === 'legacy-admin' ? [] : [{ id: 'foreign-branch', organizationId: 'foreign-company', name: 'Sede ajena QA', status: 'ACTIVO' }]),
          { id: 'inactive-branch', organizationId, name: 'Sede inactiva QA', status: 'INACTIVO' },
        ];
        else if (path.endsWith('/branches')) body = [ownBranch];
        else if (path.endsWith('/rbac/roles') || path.endsWith('/rbac/assignable-roles')) body = roles;
        else if (path.endsWith('/accounts') && request.method() === 'POST') {
          posts.push(request.postDataJSON());
          captureCreate();
          if (scenario === 'replaced-session') return createReleased.then(() => route.fulfill({ status: 201, json: { id: 'created-worker', email: 'new-worker@example.test', roles: ['RECEPCION'], status: 'ACTIVO' } }));
          return route.fulfill({ status: 201, json: { id: 'created-worker', email: 'new-worker@example.test', roles: ['RECEPCION'], status: 'ACTIVO' } });
        } else if (path.endsWith('/accounts')) body = [{ id: 'worker', email: 'worker@example.test', roles: ['RECEPCION'], status: 'ACTIVO' }];
        return route.fulfill({ json: body });
      });

      try {
        await page.goto(base + '/personal', { waitUntil: 'domcontentloaded' });
        const privacy = page.getByRole('button', { name: 'Rechazar opcionales', exact: true });
        if (await privacy.count()) {
          const beforeConsentScroll = await page.evaluate(() => window.scrollY);
          await privacy.click();
          await settle(page);
          assert.ok(Math.abs(await page.evaluate(() => window.scrollY) - beforeConsentScroll) <= 2,
            'Saving consent must not jump to the end of the workspace');
        }
        if (scenario !== 'legacy-admin') {
          await page.getByRole('combobox', { name: 'Empresa de trabajo', exact: true }).click();
          await page.getByRole('option', { name: 'Empresa QA', exact: true }).click();
        }
        await page.getByRole('row').filter({ hasText: 'worker@example.test' }).waitFor({ state: 'visible' });
        const create = page.getByRole('button', { name: 'Nuevo Colaborador', exact: true });
        await create.waitFor({ state: 'visible' });
        await settle(page);
        if (['pending', 'inactive', 'unknown', 'unavailable'].includes(scenario)) {
          await page.screenshot({ path: `${output}/${scenario}-${width}.png`, fullPage: true });
          assert.equal(await create.isDisabled(), true, 'A license does not establish that its organization is active');
          const companyNotice = page.getByRole('alert').filter({ hasText: /activación|inactiva|confirmar el estado/i });
          await companyNotice.waitFor({ state: 'visible' });
          await settle(page);
          await page.screenshot({ path: `${output}/${scenario}-${width}.png`, fullPage: true });
          assert.equal(posts.length, 0);
          if (scenario === 'pending') {
            const coveredText = await page.evaluate(() => {
              const button = [...document.querySelectorAll('button')].find(node => node.textContent === 'Privacidad y permisos');
              const bounds = button.getBoundingClientRect();
              const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
              let node, covered = 0;
              while ((node = walker.nextNode())) {
                if (!node.textContent.trim()) continue;
                const range = document.createRange(); range.selectNodeContents(node);
                for (const rect of range.getClientRects()) {
                  if (Math.min(rect.right,bounds.right)>Math.max(rect.left,bounds.left)
                    && Math.min(rect.bottom,bounds.bottom)>Math.max(rect.top,bounds.top)) covered++;
                }
              }
              return covered;
            });
            assert.equal(coveredText, 0, 'Privacy preferences must not cover workspace text');
            assert.match(await companyNotice.innerText(), /pendiente de activación/i);
            await companyNotice.getByRole('button', { name: 'Revisar activación', exact: true }).click();
            await page.waitForURL(url => url.pathname !== '/personal');
          } else if (scenario === 'inactive') {
            assert.match(await companyNotice.innerText(), /inactiva/i);
          } else {
            assert.match(await companyNotice.innerText(), /confirmar el estado/i);
            recovered = true;
            await companyNotice.getByRole('button', { name: 'Reintentar', exact: true }).click();
            await page.waitForFunction(() => [...document.querySelectorAll('button')].some(button => button.textContent.includes('Nuevo Colaborador') && !button.disabled));
            assert.ok(licenseReads >= 3, 'An unknown organization must be rechecked against the authorized source');
          }
        } else {
          assert.equal(await create.isDisabled(), false);
          await create.click();
          const dialog = page.getByRole('dialog', { name: 'Alta de Personal', exact: true });
          await dialog.getByLabel('Correo Institucional', { exact: false }).fill('new-worker@example.test');
          await dialog.getByLabel('Contraseña Inicial', { exact: false }).fill('synthetic-initial-password');
          await dialog.getByRole('combobox', { name: 'Sede asignada', exact: true }).click();
          assert.equal(await page.getByRole('option', { name: 'Sede ajena QA', exact: true }).count(), 0);
          assert.equal(await page.getByRole('option', { name: 'Sede inactiva QA', exact: true }).count(), 0);
          await page.getByRole('option', { name: 'Sede autorizada QA', exact: true }).click();
          await dialog.getByRole('button', { name: 'Registrar Colaborador', exact: true }).click();
          if (scenario === 'replaced-session') {
            await createCaptured;
            await page.evaluate(() => {
              const session = JSON.parse(localStorage.getItem('gymvip_session'));
              localStorage.setItem('gymvip_session', JSON.stringify({ ...session, token: 'replacement-synthetic-session' }));
              window.dispatchEvent(new StorageEvent('storage', { key: 'gymvip_session' }));
            });
            await dialog.waitFor({ state: 'detached' });
            const response = page.waitForResponse(response => response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/v1/accounts');
            releaseCreate();
            await response;
            await settle(page);
            assert.equal(await page.getByRole('dialog', { name: 'Alta de Personal', exact: true }).count(), 0);
            assert.ok(!(await page.locator('body').innerText()).includes('new-worker@example.test'), 'A late creation response must not appear in the replacement session');
          }
          await dialog.waitFor({ state: 'hidden' });
          assert.equal(posts.length, 1);
          assert.equal(posts[0].branchId, branchId);
          assert.equal(posts[0].organizationId, scenario === 'legacy-admin' ? undefined : organizationId);
          if (scenario === 'legacy-admin') assert.equal(licenseReads, 0, 'Ordinary staff management must not acquire platform access');
          await settle(page);
          await page.screenshot({ path: `${output}/${scenario}-${width}.png`, fullPage: true });
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        results.push({ width, scenario, passed: true, mockedApi: true, accountPosts: posts.length });
      } finally { await context.close(); }
    }
  }
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results));
} finally { await browser.close(); }
