import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { ROLE_PERMISSION_MAP } from '../src/domain/policy/permissionsService.js';
import { resolveRouteDecision } from '../src/domain/policy/routePolicies.js';
import { resolveModuleNavigationPlan } from '../src/domain/model/moduleCatalog.js';

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:5175';
const out = 'node_modules/.cache/gymvip-qa/routing-evidence';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
const results = [];
const org = '11111111-1111-4111-8111-111111111111';
const branch = '22222222-2222-4222-8222-111111111111';
const push = (page, path) => page.evaluate(path => { history.pushState({}, '', path); dispatchEvent(new PopStateEvent('popstate')); }, path);
async function fixture(role, flags = {}, seeded = true, width = 1440) {
  const ctx = await browser.newContext({ viewport: { width, height: 1000 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.setDefaultNavigationTimeout(30000);
  const errors = [], requests = [];
  const user = { id: 'qa-' + role, email: 'qa@example.test', firstName: 'Prueba', lastName: 'Sintética', roles: [role], organizationId: org, branchId: branch, status: 'ACTIVO', mfaEnabled: true, ...flags };
  page.on('pageerror', error => errors.push(error.message));
  await ctx.addInitScript(({ user, seeded }) => {
    if (seeded && !sessionStorage.getItem('seeded')) {
      localStorage.setItem('gymvip_session', JSON.stringify({ token: 'qa-fixture', user, lastActivity: Date.now() }));
      sessionStorage.setItem('seeded', 'yes');
    }
  }, { user, seeded });
  await page.route('**/*ingest*', r => r.fulfill({ json: {} }));
  await page.route('**/api/v1/**', async r => {
    const path = new URL(r.request().url()).pathname;
    requests.push(path);
    let body = [];
    if (path.endsWith('/auth/login')) body = { token: 'qa-fixture', ...user };
    else if (path.endsWith('/auth/me')) body = user;
    else if (path.endsWith('/enterprise/branches')) body = [{ id: branch, name: 'Sede QA', organizationId: org, status: 'ACTIVO' }];
    else if (path.endsWith('/clients') || path.endsWith('/coverage')) body = { content: [], totalElements: 0, totalPages: 0 };
    else if (path.endsWith('/member-app/session')) body = { mustChangePassword: false };
    else if (path.endsWith('/member-app/me')) body = { client: { firstName: 'Prueba', lastName: 'Sintética' }, coverage: { planName: null, state: 'SIN_MEMBRESIA', lastIncludedDate: null }, attendanceCount: 0, attendance: [] };
    else if (path.endsWith('/reminders/config')) body = { enabled: false };
    await r.fulfill({ json: body });
  });
  return { ctx, page, user, errors, requests };
}
async function dismiss(page) {
  const reject = page.getByRole('button', { name: 'Rechazar opcionales', exact: true });
  if (await reject.isVisible()) await reject.click();
}
async function login(page) {
  await page.getByLabel('Correo Institucional', { exact: true }).fill('qa@example.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('SyntheticPassword123');
  await page.getByRole('button', { name: 'Iniciar Sesión', exact: true }).click();
}
try {
  for (const width of [390, 1440]) {
    const f = await fixture('SUPER_ADMIN', {}, false, width);
    try {
      await f.page.goto(base + '/'); await dismiss(f.page); await login(f.page);
      await f.page.getByRole('heading', { name:'Centro de espacios de trabajo', exact:true }).waitFor();
      await f.page.waitForURL('**/modulos');
      const sidebar = f.page.locator('#app-sidebar');
      assert.equal(await sidebar.getByRole('button', { name:'Módulos', exact:true, includeHidden:true }).count(), 0);
      assert.equal(await sidebar.getByRole('button', { name:'Inicio', exact:true, includeHidden:true }).count(), 0);
      assert.equal(await f.page.getByRole('button', { name:'Volver a módulos', exact:true }).count(), 0);
      assert.ok(!f.requests.some(path => path.endsWith('/platform/metrics')), 'la entrada del hub no consulta el resumen SaaS');
      await f.page.getByRole('button', { name:'Abrir espacio Afiliaciones B2B', exact:true }).click();
      await f.page.waitForURL('**/plataforma/solicitudes');
      const back = f.page.getByRole('button', { name:'Volver a módulos', exact:true });
      await back.waitFor();
      assert.equal(await back.count(), 1);
      await back.click();
      await f.page.waitForURL('**/modulos');
      await f.page.goBack(); await f.page.waitForURL('**/plataforma/solicitudes');
      await f.page.reload(); await back.waitFor();
      await f.page.getByRole('button', { name:'Usar navegación anterior', exact:true }).click();
      await f.page.waitForURL('**/plataforma/resumen');
      assert.equal(await back.count(), 0);
      assert.equal(await sidebar.getByRole('button', { name:'Inicio', exact:true, includeHidden:true }).count(), 1);
      await f.page.getByRole('button', { name:'Probar centro de espacios Beta', exact:true }).click();
      await f.page.waitForURL('**/modulos');
      assert.deepEqual(f.errors, []);
      results.push({ role:'SUPER_ADMIN', width, defaultHubLogin:true, oneReturn:true, deepLinkAndReload:true, legacyFallback:true });
    } finally { await f.ctx.close(); }
  }
  const rolesToCheck = process.env.QA_ROUTING_ROLES?.split(',').filter(Boolean)
    || (process.env.QA_ROUTING_FOCUSED ? [] : Object.keys(ROLE_PERMISSION_MAP));
  for (const role of rolesToCheck) {
    console.log('Checking ' + role);
    const f = await fixture(role, {}, false);
    try {
      await f.page.goto(base + '/mi-perfil'); await dismiss(f.page);
      await login(f.page);
      if (role === 'CLIENTE') {
        await f.page.locator('.member-app').waitFor();
        assert.equal(await f.page.locator('.app-sidebar').count(), 0);
        await f.page.reload(); await f.page.locator('.member-app').waitFor();
        await push(f.page, '/plataforma/solicitudes');
        await f.page.locator('.member-app').waitFor();
        assert.equal(await f.page.locator('.app-sidebar').count(), 0);
      } else {
        await f.page.getByRole('heading', { name: 'Mi Perfil Personal y Seguridad', exact: true }).waitFor();
        await f.page.reload();
        await f.page.getByRole('heading', { name: 'Mi Perfil Personal y Seguridad', exact: true }).waitFor();
        // Navigation button, browser back, forward and URL entry share the policy.
        await f.page.locator('.app-sidebar').getByRole('button', { name: /soporte/i }).first().click();
        await f.page.waitForURL('**/soporte');
        await f.page.goBack(); await f.page.waitForURL('**/mi-perfil');
        await f.page.goForward(); await f.page.waitForURL('**/soporte');
        await push(f.page, '/plataforma/solicitudes');
        const expected = role === 'SUPER_ADMIN' ? 'platformRequests' : role === 'SOPORTE_PLATAFORMA' ? 'support' : ['AUDITOR', 'AUDITOR_EMPRESA'].includes(role) ? 'reports' : 'forbidden';
        await f.page.waitForURL('**/' + ({ forbidden: '403', support: 'soporte', reports: 'reportes', platformRequests: 'plataforma/solicitudes' }[expected]));
        if (expected === 'forbidden') await f.page.getByRole('heading', { name: 'Acceso Restringido por Rol', exact: true }).waitFor();
        await f.page.goto(base + '/plataforma/solicitudes');
        await f.page.waitForURL('**/' + ({ forbidden: '403', support: 'soporte', reports: 'reportes', platformRequests: 'plataforma/solicitudes' }[expected]));
        await push(f.page, '/mi-perfil');
        await f.page.getByRole('heading', { name: 'Mi Perfil Personal y Seguridad', exact: true }).waitFor();
        if (role === 'SUPER_ADMIN') {
          await push(f.page, '/miembros');
          await f.page.getByRole('combobox', { name: 'Empresa de trabajo', exact: true }).waitFor();
          assert.equal(f.requests.some(path => path.endsWith('/clients')), false, 'sin empresa no consulta clientes');
        }
        // Every module offered by the actual plan must have an authorized destination.
        for (const module of resolveModuleNavigationPlan(f.user).modules) {
          assert.equal(resolveRouteDecision(f.user, module.targetView).allowed, true, module.id);
        }
      }
      // Simulate a logout in another tab; old history cannot recover the session.
      await f.page.evaluate(() => { localStorage.removeItem('gymvip_session'); dispatchEvent(new StorageEvent('storage', { key: 'gymvip_session' })); });
      await f.page.getByRole('button', { name: 'Iniciar Sesión', exact: true }).waitFor();
      await f.page.goBack();
      await f.page.getByRole('button', { name: 'Iniciar Sesión', exact: true }).waitFor();
      await login(f.page);
      await f.page.waitForFunction(() => document.querySelector('.app-sidebar,.member-app') !== null);
      assert.deepEqual(f.errors, [], role);
      results.push({ role, login: true, directURL: true, reload: true, history: true, logoutAndNewSession: true });
    } finally { await f.ctx.close(); }
  }
  const modules = await fixture('ADMIN_EMPRESA');
  try {
    await modules.page.goto(base + '/modulos'); await dismiss(modules.page);
    await modules.page.getByRole('list', { name: 'Módulos autorizados', exact: true }).waitFor();
    await modules.page.getByRole('button', { name: 'Abrir módulo Operaciones y Recepción: Recepción', exact: true }).click();
    await modules.page.waitForURL('**/miembros');
    await modules.page.getByRole('heading', { name: 'Directorio de Miembros', exact: true }).waitFor();
    await modules.page.goBack(); await modules.page.waitForURL('**/modulos');
    await modules.page.getByRole('list', { name: 'Módulos autorizados', exact: true }).waitFor();
    await modules.page.goForward(); await modules.page.waitForURL('**/miembros');
    assert.deepEqual(modules.errors, []);
    results.push({ modulePortalButton: true, moduleBackForward: true });
  } finally { await modules.ctx.close(); }
  const revoked = await fixture('ADMIN_EMPRESA');
  try {
    await revoked.page.goto(base + '/configuracion/importar-datos'); await dismiss(revoked.page);
    await revoked.page.getByRole('heading', { name: 'Centro de Importación Masiva', exact: true }).waitFor();
    await revoked.page.locator('.app-sidebar').getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
    await revoked.page.getByRole('button', { name: 'Iniciar Sesión', exact: true }).waitFor();
    revoked.user.permissions = [];
    await login(revoked.page);
    await revoked.page.waitForURL('**/403');
    await revoked.page.getByRole('heading', { name: 'Acceso Restringido por Rol', exact: true }).waitFor();
    await push(revoked.page, '/configuracion/importar-datos');
    await revoked.page.waitForURL('**/403');
    await revoked.page.reload();
    await revoked.page.getByRole('heading', { name: 'Acceso Restringido por Rol', exact: true }).waitFor();
    await push(revoked.page, '/mi-perfil');
    await revoked.page.goBack(); await revoked.page.waitForURL('**/403');
    assert.equal(await revoked.page.locator('.app-sidebar').getByRole('button', { name: 'Importación Masiva', exact: true }).count(), 0);
    assert.deepEqual(revoked.errors, []);
    results.push({ revokedPermissionsNewSession: true, directAndPopstateAndReloadDenied: true });
  } finally { await revoked.ctx.close(); }
  const http = await fixture('RECEPCION');
  try {
    await http.page.route('**/api/v1/support/tickets**', r => r.fulfill({ status: 403, json: { message: 'QA acceso rechazado' } }));
    await http.page.goto(base + '/soporte'); await dismiss(http.page);
    await http.page.getByText('QA acceso rechazado', { exact: true }).waitFor();
    assert.ok(await http.page.evaluate(() => localStorage.getItem('gymvip_session')));
    await http.page.route('**/api/v1/support/tickets**', r => r.fulfill({ status: 401, json: { message: 'QA sesión vencida' } }));
    await http.page.reload();
    await http.page.getByRole('button', { name: 'Iniciar Sesión', exact: true }).waitFor();
    assert.equal(await http.page.evaluate(() => localStorage.getItem('gymvip_session')), null);
    assert.deepEqual(http.errors, []);
    results.push({ http403RetainsSession: true, http401LogsOut: true });
  } finally { await http.ctx.close(); }
  for (const [flag, title] of [['firstAccessPasswordRequired', 'Crea tu contraseña'], ['mfaEnrollmentRequired', 'Protege tu cuenta de plataforma'], ['directoryOnly', 'Explora gimnasios']]) {
    const f = await fixture('SUPER_ADMIN', { [flag]: true });
    try {
      await f.page.goto(base + '/plataforma/solicitudes'); await dismiss(f.page);
      await f.page.getByRole('heading', { name: title, exact: true }).waitFor();
      await push(f.page, '/miembros');
      await f.page.getByRole('heading', { name: title, exact: true }).waitFor();
      assert.equal(f.requests.some(path => path.includes('/platform/') || path.endsWith('/clients')), false);
      results.push({ gate: flag, blocked: true });
    } finally { await f.ctx.close(); }
  }
  const f = await fixture('ADMIN_EMPRESA');
  try {
    await f.page.goto(base + '/ruta-no-existe'); await dismiss(f.page);
    await f.page.getByRole('heading', { name: 'Ruta No Encontrada', exact: true }).waitFor();
    for (const width of [1440, 768, 390]) {
      await f.page.setViewportSize({ width, height: 1000 });
      await f.page.screenshot({ path: `${out}/unknown-${width}.png`, fullPage: true, animations: 'disabled' });
    }
    await f.page.goto(base + '/restablecer-contrasena');
    await f.page.getByRole('heading', { name: /Restablec.*contraseña/i }).first().waitFor();
    assert.equal(await f.page.locator('.app-sidebar').count(), 0);
    results.push({ unknown404: true, recoveryPublic: true });
  } finally { await f.ctx.close(); }
  const roles = results.filter(row => row.role).length;
  await writeFile(`${out}/${process.env.QA_ROUTING_FOCUSED ? 'focused-result' : 'result'}.json`, JSON.stringify({ status: 'APROBADO', mockedApi: true, results }, null, 2));
  console.log(JSON.stringify({ status: 'APROBADO', mockedApi: true, cases: results.length, roles }));
} catch (error) {
  await writeFile(`${out}/failure.json`, JSON.stringify({ status: 'FALLIDO', completed: results, error: error.message }, null, 2));
  throw error;
} finally { await browser.close(); }
