import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = new URL(process.env.QA_BASE_URL || 'http://127.0.0.1:5175');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname));
const evidence = 'node_modules/.cache/gymvip-qa/b2b-onboarding';
await mkdir(evidence, { recursive: true });
const organizationId = 'e1111111-1111-4111-8111-111111111111';
const ruc = '20999000003';
const directRuc = '20999000011';
const directName = 'Gimnasio Luna QA';
const directId = 'e1111111-1111-4111-8111-222222222222';
const request = {
  id: 'f1111111-1111-4111-8111-111111111111',
  businessName: 'Gimnasio Sol QA',
  commercialName: 'Gimnasio Sol QA',
  ruc,
  contactName: 'Contacto QA',
  contactEmail: 'contacto@example.test',
  requestedPlanCode: 'PRO',
  legalAccepted: true,
  status: 'RECIBIDA',
  createdAtUtc: '2026-12-01T15:00:00Z',
};
const company = { organizationId, organizationName: 'Gimnasio Sol QA', organizationStatus: 'PENDIENTE_ACTIVACION', emailStatus: 'PENDING' };
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });

async function open(width, role) {
  const auth = { id: role + '-qa', roles: [role], email: 'gymvip@example.test', mfaEnabled: true, ...(role === 'SUPER_ADMIN' ? {} : { organizationId }) };
  const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  const approvals = [];
  const creations = [];
  const scenario = { legacy: false, rejectContact: false };
  page.on('pageerror', error => errors.push(error.message));
  await context.addInitScript(user => localStorage.setItem('gymvip_session', JSON.stringify({ token: 'mock-b2b', user, lastActivity: Date.now() })), auth);
  await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.fallback() : route.abort());
  await context.route('**/api/v1/**', async route => {
    const { pathname } = new URL(route.request().url());
    const method = route.request().method();
    let status = 200;
    let body = [];
    if (pathname.endsWith('/auth/me')) body = auth;
    else if (pathname.endsWith('/preferences')) body = {};
    else if (pathname.endsWith('/public/legal/documents') && scenario.legacy) {
      status = 404;
      body = { code: 'ENDPOINT_NOT_FOUND' };
    }
    else if (pathname.endsWith('/platform/plans')) body = [
      { code: 'PRO', name: 'Pro QA', isActive: true },
      { code: 'ANTIGUO', name: 'Plan retirado QA', isActive: false },
    ];
    else if (pathname.endsWith('/company-ruc/lookup')) {
      assert.equal(route.request().headers().authorization, undefined);
      assert.deepEqual(route.request().postDataJSON(), { ruc:directRuc });
      body = { success: true, code: 'FOUND', ruc:directRuc, businessName: directName, address: 'Dirección QA', fiscalStatus: 'ACTIVO', fiscalCondition: 'HABIDO' };
    } else if (pathname.endsWith('/platform/organizations') && method === 'POST') {
      creations.push(route.request().postDataJSON());
      if (scenario.rejectContact) {
        status = 409;
        body = { code: 'CONTACT_ACCOUNT_CONFLICT' };
      } else {
        status = 201;
        body = { ...company, organizationId:directId, organizationName:directName };
      }
    } else if (pathname.endsWith('/platform/licenses')) {
      body = creations.length || approvals.length > 1 ? [{ id:'lic-qa', ...company, taxId:ruc, planCode:'PRO', status:'TRIAL' }] : [];
    } else if (pathname.endsWith('/platform/company-requests')) {
      body = [approvals.length > 1 ? { ...request, status:'APROBADA', approvedOrganizationId:organizationId } : request];
    } else if (pathname.endsWith('/approve')) {
      approvals.push(route.request().postDataJSON());
      if (approvals.length === 1) {
        status = 503;
        body = { code:'PROVIDER_UNAVAILABLE' };
      } else body = { ...company, requestId:request.id, status:'APROBADA' };
    } else if (pathname.endsWith('/metrics')) body = {};
    await route.fulfill({ status, json:body });
  });
  return { context, page, errors, approvals, creations, scenario };
}

try {
  for (const width of [390, 1440]) {
    const fixture = await open(width, 'SUPER_ADMIN');
    const { context, page, errors, approvals, creations, scenario } = fixture;
    try {
      await page.goto(new URL('/plataforma/solicitudes', base).href);
      await page.getByRole('button', { name:'Rechazar opcionales', exact:true }).click();
      scenario.legacy = true;
      await page.getByRole('button', { name:'Aprobar y crear', exact:true }).click();
      const approval = page.getByRole('dialog', { name:'Aprobar y crear empresa' });
      const confirm = approval.getByRole('button', { name:'Aprobar y crear', exact:true });
      assert.equal(await confirm.isEnabled(), false);
      await approval.getByRole('checkbox', { name:/Autorizo a este contacto/ }).check();
      await confirm.click();
      await approval.getByText(/La aprobación de empresas requiere actualizar la versión/).waitFor();
      assert.equal(approvals.length, 0);
      assert.equal(await approval.getByRole('button', { name:'Reintentar operación' }).count(), 0);
      await approval.screenshot({ path:`${evidence}/aprobacion-version-${width}.png`, animations:'disabled' });
      await approval.getByRole('button', { name:'Cerrar' }).click();
      await approval.waitFor({ state:'hidden' });
      scenario.legacy = false;
      await page.getByRole('button', { name:'Aprobar y crear', exact:true }).click();
      await approval.getByRole('checkbox', { name:/Autorizo a este contacto/ }).check();
      await confirm.click();
      await approval.getByText(/consulta fiscal no está disponible/).waitFor();
      await approval.getByRole('button', { name:'Reintentar operación' }).click();
      await page.getByText(/Empresa creada. El acceso del contacto queda pendiente/).waitFor();
      assert.equal(approvals.length, 2);
      assert.deepEqual(approvals[0], approvals[1]);
      assert.equal(approvals[1].contactAuthorized, true);
      assert.match(approvals[1].requestId, /^[a-f0-9-]{36}$/);
      await page.getByRole('alert').filter({ hasText:/Empresa creada. El acceso/ }).getByRole('button', { name:'Abrir empresa' }).click();
      await page.waitForURL('**/empresas');
      await page.getByRole('button', { name:'Ver empresas y crear empresa' }).click();

      await page.getByRole('button', { name:'Nueva empresa', exact:true }).click();
      const form = page.getByRole('dialog', { name:'Nueva empresa', exact:true });
      const rucInput = form.getByRole('textbox', { name:'RUC', exact:true });
      await rucInput.fill(directRuc);
      await rucInput.blur();
      await form.getByText('ACTIVO · HABIDO').waitFor();
      assert.equal(await form.getByRole('textbox', { name:'Nombre comercial' }).inputValue(), directName);
      for (const [label, value] of Object.entries({ Ciudad:'Lima', Distrito:'Lima', 'Nombre del contacto':'Contacto QA', 'Correo del administrador':'contacto@example.test', 'Teléfono de contacto':'999999999' })) {
        await form.getByRole('textbox', { name:label, exact:true }).fill(value);
      }
      await form.getByRole('combobox', { name:'Plan solicitado' }).click();
      assert.equal(await page.getByRole('option', { name:'Plan retirado QA' }).count(), 0);
      await page.getByRole('option', { name:'Pro QA' }).click();
      await form.getByRole('checkbox', { name:/Autorizo a este contacto/ }).check();
      scenario.rejectContact = true;
      await form.getByRole('button', { name:'Crear empresa' }).click();
      const contactError = form.getByText(/El correo pertenece a otra cuenta/);
      await contactError.waitFor();
      assert.ok(await contactError.evaluate(node => {
        const rect = node.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= innerHeight;
      }));
      await form.screenshot({ path:`${evidence}/alta-contacto-${width}.png`, animations:'disabled' });
      await form.getByRole('textbox', { name:'Correo del administrador' }).fill('nuevo@example.test');
      scenario.rejectContact = false;
      await form.getByRole('button', { name:'Crear empresa' }).click();
      await page.getByText(/Empresa creada, pendiente de activación del contacto/).waitFor();
      assert.equal(creations.length, 2);
      assert.notEqual(creations[0].requestId, creations[1].requestId);
      assert.equal(creations[1].contactEmail, 'nuevo@example.test');
      assert.equal(creations[1].estimatedMembers, 0);
      assert.equal(creations[1].ruc, directRuc);
      assert.equal(creations[1].legalAccepted, undefined);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
      assert.deepEqual(errors, []);
      console.log('B2B portal ' + width + ' px: aprobación, reintento, alta y selección');
    } finally {
      await context.close();
    }
  }

  const { context, page, creations } = await open(390, 'ADMIN_EMPRESA');
  try {
    await page.goto(new URL('/empresas', base).href);
    await page.getByRole('button', { name:'Rechazar opcionales', exact:true }).click();
    await page.getByText(/Registra las sedes de tu empresa/).waitFor();
    assert.equal(await page.getByRole('button', { name:'Nueva empresa', exact:true }).count(), 0);
    assert.equal(creations.length, 0);
  } finally {
    await context.close();
  }
} finally {
  await browser.close();
}
