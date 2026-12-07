import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:5178';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const output = 'node_modules/.cache/gymvip-qa/staff-role-policy';
await mkdir(output, { recursive: true });
const organizationId = '11111111-1111-4111-8111-111111111111';
const branchId = '22222222-2222-4222-8222-111111111111';
const roles = [
  { code: 'RECEPCION', displayName: 'Colaborador', level: 'BRANCH', privileged: false },
  { code: 'GERENTE_GENERAL', displayName: 'Gerente General', level: 'ORGANIZATION', privileged: false },
  ...['ADMIN_EMPRESA', 'SUPER_ADMIN', 'SOPORTE_PLATAFORMA'].map(code => ({ code, displayName: code, privileged: true })),
];
const staff = [
  { id: 'worker', email: 'worker@example.test', firstName: 'Colaborador', lastName: 'Prueba', roles: ['RECEPCION'], status: 'ACTIVO' },
  { id: 'admin', email: 'admin@example.test', firstName: 'Responsable', lastName: 'Prueba', roles: ['ADMIN_EMPRESA'], status: 'ACTIVO' },
];
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
const results = [];
try {
  for (const width of [390, 1440]) for (const actorRole of ['ADMIN_EMPRESA', 'SUPER_ADMIN']) {
    const context = await browser.newContext({ viewport: { width, height: 1050 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    const mutations = [];
    const user = { id: 'operator', email: 'operator@example.test', firstName: 'Operador', roles: [actorRole], mfaEnabled: true, organizationId, primaryBranchId: branchId };
    await context.addInitScript(user => localStorage.setItem('gymvip_session', JSON.stringify({ token: 'synthetic-staff-session', lastActivity: Date.now(), user })), user);
    await page.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.fallback() : route.abort());
    await page.route('**/api/v1/**', route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      let body = [];
      if (request.method() !== 'GET') mutations.push(path);
      if (path.endsWith('/auth/me')) body = user;
      else if (path.endsWith('/preferences')) body = {};
      else if (path.endsWith('/platform/licenses')) body = [{ id: 'license', organizationId, organizationName: 'Empresa QA', organizationStatus: 'ACTIVO', status: 'ACTIVA', planCode: 'PRO' }];
      else if (path.endsWith('/branches')) body = [{ id: branchId, organizationId, name: 'Sede QA', status: 'ACTIVO' }];
      else if (path.endsWith('/rbac/roles') || path.endsWith('/rbac/assignable-roles')) body = roles;
      else if (path.endsWith('/accounts')) body = [...staff, { id: user.id, email: 'previous-operator@example.test', firstName: 'Mi cuenta', roles: user.roles, status: 'ACTIVO' }];
      return route.fulfill({ json: body });
    });
    try {
      await page.goto(base + '/personal', { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.getByRole('button', { name: 'Rechazar opcionales', exact: true }).click();
      if (actorRole === 'SUPER_ADMIN') {
        await page.getByRole('combobox', { name: 'Empresa de trabajo', exact: true }).click();
        await page.getByRole('option', { name: 'Empresa QA', exact: true }).click();
      }
      await page.getByRole('button', { name: 'Nuevo Colaborador', exact: true }).click();
      assert.deepEqual(await page.locator('#staff-role option').evaluateAll(items => items.map(item => item.value)), ['RECEPCION', 'GERENTE_GENERAL']);
      await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
      const ownAccount = page.getByRole('row').filter({ hasText: 'previous-operator@example.test' });
      assert.equal(await ownAccount.getByRole('button', { name: /Ayudar a recuperar acceso/ }).count(), 0, 'A stale email must not expose delegated recovery for the signed-in account');
      assert.equal(await ownAccount.getByRole('button', { name: 'Privilegios', exact: true }).count(), 0);
      assert.equal(await ownAccount.getByRole('button', { name: 'Inactivar', exact: true }).isDisabled(), true);
      assert.equal(await ownAccount.getByRole('button', { name: 'Mi perfil', exact: true }).count(), 1);
      const worker = page.getByRole('row').filter({ hasText: 'worker@example.test' });
      await worker.getByRole('button', { name: /Editar perfil y rol/ }).click();
      assert.deepEqual(await page.locator('#staff-edit-role option').evaluateAll(items => items.map(item => item.value)), ['RECEPCION', 'GERENTE_GENERAL']);
      await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
      await page.getByRole('row').filter({ hasText: 'admin@example.test' }).getByRole('button', { name: /Editar perfil y rol/ }).click();
      assert.equal(await page.locator('#staff-edit-role').isDisabled(), true);
      await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
      if (actorRole === 'SUPER_ADMIN') {
        await worker.getByRole('button', { name: 'Privilegios', exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Modificar privilegios' });
        const authenticatorCode = dialog.getByLabel(/^Código de tu app autenticadora/);
        await authenticatorCode.waitFor({ state: 'visible' });
        const help = await authenticatorCode.getAttribute('aria-describedby');
        assert.ok(help, 'Authenticator instructions must be associated with the code field');
        assert.match(await page.locator(`[id="${help}"]`).innerText(), /6 dígitos.*vinculada a tu cuenta/s);
        assert.match(await page.locator(`[id="${help}"]`).innerText(), /No se envía por correo ni SMS/);
        assert.equal(await authenticatorCode.getAttribute('pattern'), '[0-9]{6}');
        assert.equal(await authenticatorCode.getAttribute('required'), '');
        assert.equal(await dialog.getByLabel('Tu contraseña actual').getAttribute('required'), '');
        assert.equal(await dialog.getByRole('button', { name: 'Configurar MFA en mi perfil', exact: true }).count(), 1);
        assert.match(await dialog.innerText(), /Si aún no configuraste.*Verificación en dos pasos/s);
        await dialog.evaluate(element => Promise.all(element.getAnimations({ subtree: true })
          .filter(animation => animation.effect?.getTiming().iterations !== Infinity)
          .map(animation => animation.finished.catch(() => {}))));
        const dialogBounds = await dialog.boundingBox();
        const confirmBounds = await dialog.getByRole('button', { name: 'Confirmar cambio', exact: true }).boundingBox();
        assert.ok(dialogBounds.x >= 0 && dialogBounds.y >= 0 && dialogBounds.x + dialogBounds.width <= width && dialogBounds.y + dialogBounds.height <= 1050, 'The complete dialog must fit the viewport');
        assert.ok(confirmBounds.y + confirmBounds.height <= 1050, 'The confirmation action must remain visible');
        await authenticatorCode.focus();
        await page.keyboard.press('Tab');
        assert.equal(await dialog.getByRole('button', { name: 'Configurar MFA en mi perfil', exact: true }).evaluate(element => element === document.activeElement), true);
        await page.screenshot({ path: `${output}/mfa-dialog-${width}.png` });
        await dialog.getByRole('combobox', { name: 'Rol de destino' }).click();
        await page.getByRole('option', { name: 'ADMIN_EMPRESA', exact: true }).click();
        await dialog.getByRole('button', { name: 'Confirmar cambio', exact: true }).click();
        assert.equal(mutations.some(path => path.includes('/security/privileged/')), false, 'Required step-up fields must block an empty submission');
        await dialog.getByLabel('Motivo del cambio').fill('Cambio sintético autorizado de QA');
        await dialog.getByLabel('Tu contraseña actual').fill('synthetic-password');
        await authenticatorCode.fill('12345');
        await dialog.getByRole('button', { name: 'Confirmar cambio', exact: true }).click();
        assert.equal(mutations.some(path => path.includes('/security/privileged/')), false, 'A five-digit code must not submit');
        await authenticatorCode.fill('123456');
        await dialog.getByRole('button', { name: 'Confirmar cambio', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' });
        assert.ok(mutations.includes('/api/v1/security/privileged/migrate-admin-role'));
        await worker.getByRole('button', { name: 'Privilegios', exact: true }).click();
        await dialog.getByRole('button', { name: 'Configurar MFA en mi perfil', exact: true }).click();
        await page.waitForURL('**/mi-perfil');
        await dialog.waitFor({ state: 'detached' });
        assert.equal(await dialog.count(), 0, 'Setup navigation must leave the pending privilege dialog');
      } else assert.equal(await page.getByRole('button', { name: 'Privilegios', exact: true }).count(), 0);
      assert.ok(!mutations.some(path => /\/accounts(?:\/.*)?$/.test(path)), 'Role checks must not mutate ordinary account endpoints');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: `${output}/${actorRole}-${width}.png`, fullPage: true });
      results.push({ width, actorRole, passed: true, mockedApi: true });
    } finally { await context.close(); }
  }
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results));
} finally { await browser.close(); }
